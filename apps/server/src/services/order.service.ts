import {
  and,
  count,
  desc,
  eq,
  ilike,
  inArray,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { db } from '../db';
import {
  orders,
  orderItems,
  tables,
  menuItems,
  users,
  deliveryAssignments,
  stockMovements,
  auditLogs,
} from '../models';
import { SettingsService } from './settings.service';
import {
  ORDER_STATUS,
  ROLES,
  type OrderStatus,
  type OrderType,
} from '../constants';
import { type AuthUser } from '../types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  logger,
  validateOrderTransition,
} from '../utils';

const TERMINAL_STATUSES: OrderStatus[] = [
  ORDER_STATUS.COMPLETED,
  ORDER_STATUS.CANCELLED,
  ORDER_STATUS.VOIDED,
];

const KITCHEN_ACTIVE_STATUSES: OrderStatus[] = [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.COOKING,
  ORDER_STATUS.READY,
];

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const idempotencyCache = new Map<string, { expiresAt: number; data: unknown }>();

function getIdempotentResult<T>(key: string): T | null {
  const entry = idempotencyCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    idempotencyCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setIdempotentResult(key: string, data: unknown): void {
  idempotencyCache.set(key, {
    expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
    data,
  });
}

export interface CreateOrderInput {
  type: OrderType;
  items: {
    menuItemId: string;
    quantity: number;
    notes?: string;
  }[];
  tableId?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  notes?: string;
}

export interface ListOrdersQuery {
  page: number;
  limit: number;
  status?: OrderStatus[];
  type?: OrderType;
  tableId?: string;
  search?: string;
}

async function enrichOrders(orderRows: (typeof orders.$inferSelect)[]) {
  if (orderRows.length === 0) return [];

  const orderIds = orderRows.map((o) => o.id);
  const tableIds = Array.from(
    new Set(orderRows.map((o) => o.tableId).filter((id): id is string => Boolean(id))),
  );
  const creatorIds = Array.from(new Set(orderRows.map((o) => o.createdBy)));

  const [itemRows, tableRows, userRows] = await Promise.all([
    db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
    tableIds.length > 0
      ? db
          .select({
            id: tables.id,
            tableNumber: tables.tableNumber,
            capacity: tables.capacity,
            status: tables.status,
          })
          .from(tables)
          .where(inArray(tables.id, tableIds))
      : Promise.resolve([]),
    creatorIds.length > 0
      ? db
          .select({ id: users.id, name: users.name })
          .from(users)
          .where(inArray(users.id, creatorIds))
      : Promise.resolve([]),
  ]);

  const itemsByOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  const tableMap = new Map(tableRows.map((t) => [t.id, t]));
  const userMap = new Map(userRows.map((u) => [u.id, u.name]));

  return orderRows.map((order) => ({
    ...order,
    table: order.tableId ? (tableMap.get(order.tableId) ?? null) : null,
    createdByName: userMap.get(order.createdBy) ?? null,
    items: itemsByOrder.get(order.id) ?? [],
  }));
}

async function assertOrderReadableByUser(
  order: typeof orders.$inferSelect,
  user: AuthUser,
): Promise<void> {
  if (user.role === ROLES.ADMIN || user.role === ROLES.MANAGER) return;

  if (user.role === ROLES.WAITER) {
    if (order.createdBy !== user.id) {
      throw new ForbiddenError('You can only view your own orders');
    }
    return;
  }

  if (user.role === ROLES.KITCHEN) {
    if (!KITCHEN_ACTIVE_STATUSES.includes(order.status as OrderStatus)) {
      throw new ForbiddenError('Kitchen can only view active kitchen orders');
    }
    return;
  }

  if (user.role === ROLES.DELIVERY) {
    const assignment = await db.query.deliveryAssignments.findFirst({
      where: and(
        eq(deliveryAssignments.orderId, order.id),
        eq(deliveryAssignments.deliveryUserId, user.id),
        eq(deliveryAssignments.isActive, true),
      ),
    });
    if (!assignment) {
      throw new ForbiddenError('You can only view orders assigned to you');
    }
  }
}

async function recordOrderStockMovement(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  orderId: string,
  orderNumber: number,
  userId: string,
  direction: 'deduct' | 'restore',
  reasonLabel: string,
) {
  const items = await tx
    .select({
      menuItemId: orderItems.menuItemId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  if (items.length === 0) return;

  const isDeduct = direction === 'deduct';
  await tx.insert(stockMovements).values(
    items.map((item) => ({
      menuItemId: item.menuItemId,
      type: isDeduct ? ('consumption' as const) : ('adjustment' as const),
      quantity: isDeduct ? -item.quantity : item.quantity,
      reason: `Order #${orderNumber} ${reasonLabel}`,
      referenceId: orderId,
      createdBy: userId,
    })),
  );

  if (isDeduct) {
    const uniqueItemIds = Array.from(new Set(items.map((i) => i.menuItemId)));
    const stockTotals = await tx
      .select({
        menuItemId: stockMovements.menuItemId,
        total: sql<number>`COALESCE(SUM(${stockMovements.quantity}), 0)::int`,
      })
      .from(stockMovements)
      .where(inArray(stockMovements.menuItemId, uniqueItemIds))
      .groupBy(stockMovements.menuItemId);

    for (const row of stockTotals) {
      if (Number(row.total) < 0) {
        logger.warn(
          `Low/negative stock after Order #${orderNumber}: menuItemId=${row.menuItemId}, stock=${row.total}`,
        );
      }
    }
  }
}

export const OrderService = {
  async createOrder(
    input: CreateOrderInput,
    requestingUser: AuthUser,
    idempotencyKey?: string,
    ipAddress?: string,
  ) {
    const cacheKey = idempotencyKey ? `${requestingUser.id}:${idempotencyKey}` : null;
    if (cacheKey) {
      const cached = getIdempotentResult<Awaited<ReturnType<typeof OrderService.getOrderById>>>(
        cacheKey,
      );
      if (cached) return cached;
    }

    const taxSettings = await SettingsService.getTaxSettings();

    const createdId = await db.transaction(async (tx) => {
      let targetTable: typeof tables.$inferSelect | undefined;
      if (input.type === 'dine-in') {
        if (!input.tableId) {
          throw new BadRequestError('tableId is required for dine-in orders');
        }
        targetTable = await tx.query.tables.findFirst({
          where: eq(tables.id, input.tableId),
        });
        if (!targetTable) {
          throw new NotFoundError('Table not found');
        }
      }

      const uniqueMenuIds = Array.from(new Set(input.items.map((i) => i.menuItemId)));
      const menuRows = await tx
        .select()
        .from(menuItems)
        .where(inArray(menuItems.id, uniqueMenuIds));
      const menuMap = new Map(menuRows.map((m) => [m.id, m]));

      let subtotal = 0;
      const preparedItems: {
        menuItemId: string;
        menuItemName: string;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
        notes: string | null;
      }[] = [];

      for (const item of input.items) {
        const menuItem = menuMap.get(item.menuItemId);
        if (!menuItem) {
          throw new BadRequestError(`Menu item not found: ${item.menuItemId}`);
        }
        if (!menuItem.isAvailable) {
          throw new BadRequestError(`Menu item "${menuItem.name}" is currently unavailable`);
        }

        const unitPrice = menuItem.price;
        const totalPrice = unitPrice * item.quantity;
        subtotal += totalPrice;

        preparedItems.push({
          menuItemId: menuItem.id,
          menuItemName: menuItem.name,
          quantity: item.quantity,
          unitPrice,
          totalPrice,
          notes: item.notes ?? null,
        });
      }

      const tax = SettingsService.calculateTaxPaise(subtotal, taxSettings);
      const total = subtotal + tax;

      const [newOrder] = await tx
        .insert(orders)
        .values({
          type: input.type,
          status: ORDER_STATUS.PENDING,
          tableId: input.type === 'dine-in' ? (input.tableId ?? null) : null,
          customerName: input.customerName ?? null,
          customerPhone: input.customerPhone ?? null,
          customerAddress: input.customerAddress ?? null,
          subtotal,
          discount: 0,
          tax,
          total,
          paymentStatus: 'pending',
          notes: input.notes ?? null,
          version: 1,
          createdBy: requestingUser.id,
        })
        .returning();

      await tx.insert(orderItems).values(
        preparedItems.map((item) => ({
          orderId: newOrder.id,
          menuItemId: item.menuItemId,
          menuItemName: item.menuItemName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          notes: item.notes,
        })),
      );

      if (targetTable && targetTable.status !== 'occupied') {
        await tx
          .update(tables)
          .set({ status: 'occupied', updatedAt: new Date() })
          .where(eq(tables.id, targetTable.id));
      }

      await recordOrderStockMovement(
        tx,
        newOrder.id,
        newOrder.orderNumber,
        requestingUser.id,
        'deduct',
        'placed',
      );

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: 'order_created',
        resourceType: 'order',
        resourceId: newOrder.id,
        metadata: {
          orderNumber: newOrder.orderNumber,
          type: newOrder.type,
          tableId: newOrder.tableId,
          total: newOrder.total,
        },
        ipAddress: ipAddress ?? null,
      });

      return newOrder.id;
    });

    const fullOrder = await OrderService.getOrderById(createdId, requestingUser);
    if (cacheKey) {
      setIdempotentResult(cacheKey, fullOrder);
    }
    return fullOrder;
  },

  async listOrders(query: ListOrdersQuery, requestingUser: AuthUser) {
    const conditions: SQL[] = [];

    if (query.type) {
      conditions.push(eq(orders.type, query.type));
    }
    if (query.tableId) {
      conditions.push(eq(orders.tableId, query.tableId));
    }
    if (query.status && query.status.length > 0) {
      conditions.push(inArray(orders.status, query.status));
    }
    if (query.search) {
      const term = `%${query.search}%`;
      conditions.push(
        or(
          sql`CAST(${orders.orderNumber} AS TEXT) ILIKE ${term}`,
          ilike(orders.customerName, term),
        )!,
      );
    }

    // Role-based data scoping
    if (requestingUser.role === ROLES.WAITER) {
      conditions.push(eq(orders.createdBy, requestingUser.id));
    } else if (requestingUser.role === ROLES.KITCHEN) {
      conditions.push(inArray(orders.status, KITCHEN_ACTIVE_STATUSES));
    } else if (requestingUser.role === ROLES.DELIVERY) {
      const assigned = await db
        .select({ orderId: deliveryAssignments.orderId })
        .from(deliveryAssignments)
        .where(
          and(
            eq(deliveryAssignments.deliveryUserId, requestingUser.id),
            eq(deliveryAssignments.isActive, true),
          ),
        );
      const assignedIds = assigned.map((a) => a.orderId);
      if (assignedIds.length === 0) {
        return {
          data: [],
          pagination: {
            page: query.page,
            limit: query.limit,
            total: 0,
            totalPages: 0,
          },
        };
      }
      conditions.push(inArray(orders.id, assignedIds));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: count() })
      .from(orders)
      .where(whereClause);

    const rows = await db
      .select()
      .from(orders)
      .where(whereClause)
      .orderBy(desc(orders.createdAt))
      .limit(query.limit)
      .offset(offset);

    const data = await enrichOrders(rows);
    const totalCount = Number(total);

    return {
      data,
      pagination: {
        page: query.page,
        limit: query.limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / query.limit),
      },
    };
  },

  async getOrderById(id: string, requestingUser: AuthUser) {
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, id),
    });
    if (!order) throw new NotFoundError('Order not found');

    await assertOrderReadableByUser(order, requestingUser);

    const [enriched] = await enrichOrders([order]);
    return enriched;
  },

  async updateOrderStatus(
    id: string,
    input: { status: OrderStatus; version: number },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    await db.transaction(async (tx) => {
      const existing = await tx.query.orders.findFirst({
        where: eq(orders.id, id),
      });
      if (!existing) throw new NotFoundError('Order not found');

      if (requestingUser.role === ROLES.WAITER && existing.createdBy !== requestingUser.id) {
        throw new ForbiddenError('You can only update your own orders');
      }

      validateOrderTransition({
        fromStatus: existing.status as OrderStatus,
        toStatus: input.status,
        orderType: existing.type as OrderType,
        userRole: requestingUser.role,
      });

      const updateFields: Partial<typeof orders.$inferInsert> = {
        status: input.status,
        version: existing.version + 1,
        updatedAt: new Date(),
      };
      if (input.status === ORDER_STATUS.COMPLETED) {
        updateFields.completedAt = new Date();
        updateFields.paymentStatus = 'paid';
      }

      const [updated] = await tx
        .update(orders)
        .set(updateFields)
        .where(and(eq(orders.id, id), eq(orders.version, input.version)))
        .returning();

      if (!updated) {
        throw new ConflictError(
          'Order was modified by another user. Please refresh and try again.',
        );
      }

      // Free the table only when zero active orders remain on it
      if (
        existing.type === 'dine-in' &&
        existing.tableId &&
        (input.status === ORDER_STATUS.COMPLETED || input.status === ORDER_STATUS.CANCELLED)
      ) {
        const [{ activeCount }] = await tx
          .select({ activeCount: count() })
          .from(orders)
          .where(
            and(
              eq(orders.tableId, existing.tableId),
              notInArray(orders.status, TERMINAL_STATUSES),
            ),
          );

        if (Number(activeCount) === 0) {
          await tx
            .update(tables)
            .set({ status: 'available', updatedAt: new Date() })
            .where(eq(tables.id, existing.tableId));
        }
      }

      if (input.status === ORDER_STATUS.CANCELLED) {
        await recordOrderStockMovement(
          tx,
          id,
          existing.orderNumber,
          requestingUser.id,
          'restore',
          'cancelled',
        );
      }

      if (
        input.status === ORDER_STATUS.CANCELLED ||
        input.status === ORDER_STATUS.VOIDED ||
        input.status === ORDER_STATUS.COMPLETED
      ) {
        await tx.insert(auditLogs).values({
          userId: requestingUser.id,
          action: `order_${input.status}`,
          resourceType: 'order',
          resourceId: id,
          metadata: {
            orderNumber: existing.orderNumber,
            fromStatus: existing.status,
            toStatus: input.status,
          },
          ipAddress: ipAddress ?? null,
        });
      }
    });

    return OrderService.getOrderById(id, requestingUser);
  },

  async applyDiscount(
    id: string,
    input: { discountAmount: number; discountReason: string; version: number },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    const taxSettings = await SettingsService.getTaxSettings();

    await db.transaction(async (tx) => {
      const existing = await tx.query.orders.findFirst({
        where: eq(orders.id, id),
      });
      if (!existing) throw new NotFoundError('Order not found');

      if (TERMINAL_STATUSES.includes(existing.status as OrderStatus)) {
        throw new BadRequestError(`Cannot apply discount to a ${existing.status} order`);
      }

      if (input.discountAmount > existing.subtotal) {
        throw new BadRequestError('Discount cannot exceed order subtotal');
      }

      const taxableAmount = Math.max(0, existing.subtotal - input.discountAmount);
      const newTax = SettingsService.calculateTaxPaise(taxableAmount, taxSettings);
      const newTotal = taxableAmount + newTax;

      const [updated] = await tx
        .update(orders)
        .set({
          discount: input.discountAmount,
          discountReason: input.discountReason,
          tax: newTax,
          total: newTotal,
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, id), eq(orders.version, input.version)))
        .returning();

      if (!updated) {
        throw new ConflictError(
          'Order was modified by another user. Please refresh and try again.',
        );
      }

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: 'order_discount_applied',
        resourceType: 'order',
        resourceId: id,
        metadata: {
          orderNumber: existing.orderNumber,
          oldDiscount: existing.discount,
          newDiscount: input.discountAmount,
          reason: input.discountReason,
          newTotal,
        },
        ipAddress: ipAddress ?? null,
      });
    });

    return OrderService.getOrderById(id, requestingUser);
  },

  async processPayment(
    id: string,
    input: { paymentMethod: 'cash' | 'card' | 'upi' | 'online'; version: number },
    requestingUser: AuthUser,
    idempotencyKey?: string,
    ipAddress?: string,
  ) {
    const cacheKey = idempotencyKey ? `pay:${requestingUser.id}:${idempotencyKey}` : null;
    if (cacheKey) {
      const cached = getIdempotentResult<Awaited<ReturnType<typeof OrderService.getOrderById>>>(
        cacheKey,
      );
      if (cached) return cached;
    }

    await db.transaction(async (tx) => {
      const existing = await tx.query.orders.findFirst({
        where: eq(orders.id, id),
      });
      if (!existing) throw new NotFoundError('Order not found');

      validateOrderTransition({
        fromStatus: existing.status as OrderStatus,
        toStatus: ORDER_STATUS.COMPLETED,
        orderType: existing.type as OrderType,
        userRole: requestingUser.role,
      });

      const [updated] = await tx
        .update(orders)
        .set({
          status: ORDER_STATUS.COMPLETED,
          paymentMethod: input.paymentMethod,
          paymentStatus: 'paid',
          completedAt: new Date(),
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, id), eq(orders.version, input.version)))
        .returning();

      if (!updated) {
        throw new ConflictError(
          'Order was modified by another user. Please refresh and try again.',
        );
      }

      if (existing.type === 'dine-in' && existing.tableId) {
        const [{ activeCount }] = await tx
          .select({ activeCount: count() })
          .from(orders)
          .where(
            and(
              eq(orders.tableId, existing.tableId),
              notInArray(orders.status, TERMINAL_STATUSES),
            ),
          );

        if (Number(activeCount) === 0) {
          await tx
            .update(tables)
            .set({ status: 'available', updatedAt: new Date() })
            .where(eq(tables.id, existing.tableId));
        }
      }

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: 'order_paid_completed',
        resourceType: 'order',
        resourceId: id,
        metadata: {
          orderNumber: existing.orderNumber,
          paymentMethod: input.paymentMethod,
          total: existing.total,
        },
        ipAddress: ipAddress ?? null,
      });
    });

    const fullOrder = await OrderService.getOrderById(id, requestingUser);
    if (cacheKey) {
      setIdempotentResult(cacheKey, fullOrder);
    }
    return fullOrder;
  },

  async voidOrder(
    id: string,
    input: { reason: string; version: number },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    await db.transaction(async (tx) => {
      const existing = await tx.query.orders.findFirst({
        where: eq(orders.id, id),
      });
      if (!existing) throw new NotFoundError('Order not found');

      validateOrderTransition({
        fromStatus: existing.status as OrderStatus,
        toStatus: ORDER_STATUS.VOIDED,
        orderType: existing.type as OrderType,
        userRole: requestingUser.role,
      });

      const [updated] = await tx
        .update(orders)
        .set({
          status: ORDER_STATUS.VOIDED,
          paymentStatus: 'refunded',
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, id), eq(orders.version, input.version)))
        .returning();

      if (!updated) {
        throw new ConflictError(
          'Order was modified by another user. Please refresh and try again.',
        );
      }

      await recordOrderStockMovement(
        tx,
        id,
        existing.orderNumber,
        requestingUser.id,
        'restore',
        'voided',
      );

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: 'order_voided',
        resourceType: 'order',
        resourceId: id,
        metadata: {
          orderNumber: existing.orderNumber,
          reason: input.reason,
          total: existing.total,
        },
        ipAddress: ipAddress ?? null,
      });
    });

    return OrderService.getOrderById(id, requestingUser);
  },
};
