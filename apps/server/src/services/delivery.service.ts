import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import {
  orders,
  orderItems,
  users,
  deliveryAssignments,
  cashHandovers,
  auditLogs,
} from '../models';
import { ORDER_STATUS, ORDER_TYPE, ROLES, type OrderStatus } from '../constants';
import { type AuthUser } from '../types';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  validateOrderTransition,
} from '../utils';

const MAX_ACTIVE_DELIVERIES_PER_RIDER = 5;

export const DeliveryService = {
  async listRiders() {
    const riders = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
      })
      .from(users)
      .where(and(eq(users.role, ROLES.DELIVERY), eq(users.isActive, true)));

    if (riders.length === 0) return [];

    const activeCounts = await db
      .select({
        deliveryUserId: deliveryAssignments.deliveryUserId,
        activeCount: count(),
      })
      .from(deliveryAssignments)
      .innerJoin(orders, eq(deliveryAssignments.orderId, orders.id))
      .where(
        and(
          eq(deliveryAssignments.isActive, true),
          inArray(orders.status, [ORDER_STATUS.ASSIGNED, ORDER_STATUS.OUT_FOR_DELIVERY]),
        ),
      )
      .groupBy(deliveryAssignments.deliveryUserId);

    const countMap = new Map(
      activeCounts.map((r) => [r.deliveryUserId, Number(r.activeCount)]),
    );

    return riders.map((rider) => ({
      ...rider,
      activeDeliveries: countMap.get(rider.id) ?? 0,
    }));
  },

  async listDeliveryOrders(
    query: { page: number; limit: number; status?: OrderStatus },
    requestingUser: AuthUser,
  ) {
    const conditions = [eq(orders.type, ORDER_TYPE.DELIVERY)];
    if (query.status) {
      conditions.push(eq(orders.status, query.status));
    }

    if (requestingUser.role === ROLES.DELIVERY) {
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
          pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 0 },
        };
      }
      conditions.push(inArray(orders.id, assignedIds));
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: count() })
      .from(orders)
      .where(whereClause);

    const orderRows = await db
      .select()
      .from(orders)
      .where(whereClause)
      .orderBy(desc(orders.createdAt))
      .limit(query.limit)
      .offset(offset);

    if (orderRows.length === 0) {
      return {
        data: [],
        pagination: {
          page: query.page,
          limit: query.limit,
          total: Number(total),
          totalPages: Math.ceil(Number(total) / query.limit),
        },
      };
    }

    const orderIds = orderRows.map((o) => o.id);
    const [itemRows, assignmentRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db
        .select({
          orderId: deliveryAssignments.orderId,
          deliveryUserId: deliveryAssignments.deliveryUserId,
          riderName: users.name,
          assignedAt: deliveryAssignments.assignedAt,
          pickedUpAt: deliveryAssignments.pickedUpAt,
          deliveredAt: deliveryAssignments.deliveredAt,
        })
        .from(deliveryAssignments)
        .innerJoin(users, eq(deliveryAssignments.deliveryUserId, users.id))
        .where(
          and(
            inArray(deliveryAssignments.orderId, orderIds),
            eq(deliveryAssignments.isActive, true),
          ),
        ),
    ]);

    const itemsByOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
    for (const item of itemRows) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    const assignmentByOrder = new Map(assignmentRows.map((a) => [a.orderId, a]));

    const data = orderRows.map((order) => ({
      ...order,
      items: itemsByOrder.get(order.id) ?? [],
      assignment: assignmentByOrder.get(order.id) ?? null,
    }));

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

  async assignRider(
    input: { orderId: string; deliveryUserId: string },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    return db.transaction(async (tx) => {
      const order = await tx.query.orders.findFirst({
        where: eq(orders.id, input.orderId),
      });
      if (!order) throw new NotFoundError('Order not found');
      if (order.type !== ORDER_TYPE.DELIVERY) {
        throw new BadRequestError('Only delivery orders can be assigned to a rider');
      }
      if (order.status !== ORDER_STATUS.READY && order.status !== ORDER_STATUS.ASSIGNED) {
        throw new BadRequestError(
          `Cannot assign rider when order status is '${order.status}'`,
        );
      }

      const rider = await tx.query.users.findFirst({
        where: and(eq(users.id, input.deliveryUserId), eq(users.isActive, true)),
      });
      if (!rider || rider.role !== ROLES.DELIVERY) {
        throw new BadRequestError('Selected user is not an active delivery rider');
      }

      const [{ activeCount }] = await tx
        .select({ activeCount: count() })
        .from(deliveryAssignments)
        .innerJoin(orders, eq(deliveryAssignments.orderId, orders.id))
        .where(
          and(
            eq(deliveryAssignments.deliveryUserId, rider.id),
            eq(deliveryAssignments.isActive, true),
            inArray(orders.status, [ORDER_STATUS.ASSIGNED, ORDER_STATUS.OUT_FOR_DELIVERY]),
          ),
        );

      if (Number(activeCount) >= MAX_ACTIVE_DELIVERIES_PER_RIDER) {
        throw new BadRequestError(
          `Rider already has ${MAX_ACTIVE_DELIVERIES_PER_RIDER} active deliveries`,
        );
      }

      await tx
        .update(deliveryAssignments)
        .set({ isActive: false })
        .where(
          and(
            eq(deliveryAssignments.orderId, order.id),
            eq(deliveryAssignments.isActive, true),
          ),
        );

      const [assignment] = await tx
        .insert(deliveryAssignments)
        .values({
          orderId: order.id,
          deliveryUserId: rider.id,
          assignedBy: requestingUser.id,
          isActive: true,
        })
        .returning();

      if (order.status === ORDER_STATUS.READY) {
        validateOrderTransition({
          fromStatus: ORDER_STATUS.READY,
          toStatus: ORDER_STATUS.ASSIGNED,
          orderType: ORDER_TYPE.DELIVERY,
          userRole: requestingUser.role,
        });
        await tx
          .update(orders)
          .set({
            status: ORDER_STATUS.ASSIGNED,
            version: sql`${orders.version} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, order.id));
      }

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: 'delivery_rider_assigned',
        resourceType: 'order',
        resourceId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          deliveryUserId: rider.id,
          riderName: rider.name,
        },
        ipAddress: ipAddress ?? null,
      });

      return assignment;
    });
  },

  async updateDeliveryStatus(
    orderId: string,
    input: { pickedUp?: boolean; delivered?: boolean },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    if (!input.pickedUp && !input.delivered) {
      throw new BadRequestError('Specify pickedUp or delivered');
    }

    return db.transaction(async (tx) => {
      const order = await tx.query.orders.findFirst({
        where: eq(orders.id, orderId),
      });
      if (!order) throw new NotFoundError('Order not found');
      if (order.type !== ORDER_TYPE.DELIVERY) {
        throw new BadRequestError('Not a delivery order');
      }

      const assignment = await tx.query.deliveryAssignments.findFirst({
        where: and(
          eq(deliveryAssignments.orderId, orderId),
          eq(deliveryAssignments.isActive, true),
        ),
      });
      if (!assignment) {
        throw new BadRequestError('No active rider assignment for this order');
      }

      if (
        requestingUser.role === ROLES.DELIVERY &&
        assignment.deliveryUserId !== requestingUser.id
      ) {
        throw new ForbiddenError('You are not assigned to this delivery');
      }

      const nextStatus = input.delivered
        ? ORDER_STATUS.DELIVERED
        : ORDER_STATUS.OUT_FOR_DELIVERY;

      validateOrderTransition({
        fromStatus: order.status as OrderStatus,
        toStatus: nextStatus,
        orderType: ORDER_TYPE.DELIVERY,
        userRole: requestingUser.role,
      });

      await tx
        .update(orders)
        .set({
          status: nextStatus,
          version: sql`${orders.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId));

      const [updatedAssignment] = await tx
        .update(deliveryAssignments)
        .set({
          ...(input.pickedUp ? { pickedUpAt: new Date() } : {}),
          ...(input.delivered ? { deliveredAt: new Date() } : {}),
        })
        .where(eq(deliveryAssignments.id, assignment.id))
        .returning();

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: `delivery_${nextStatus}`,
        resourceType: 'order',
        resourceId: orderId,
        metadata: { orderNumber: order.orderNumber, status: nextStatus },
        ipAddress: ipAddress ?? null,
      });

      return updatedAssignment;
    });
  },

  async createCashHandover(
    input: { amount: number; orderIds: string[]; notes?: string },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    const [handover] = await db
      .insert(cashHandovers)
      .values({
        deliveryUserId: requestingUser.id,
        managerId: requestingUser.id,
        amount: input.amount,
        orderIds: input.orderIds,
        verified: false,
        notes: input.notes ?? null,
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUser.id,
      action: 'cash_handover_submitted',
      resourceType: 'cash_handover',
      resourceId: handover.id,
      metadata: {
        amount: input.amount,
        orderCount: input.orderIds.length,
      },
      ipAddress: ipAddress ?? null,
    });

    return handover;
  },

  async listCashHandovers(
    query: { page: number; limit: number },
    requestingUser: AuthUser,
  ) {
    const whereClause =
      requestingUser.role === ROLES.DELIVERY
        ? eq(cashHandovers.deliveryUserId, requestingUser.id)
        : undefined;
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: count() })
      .from(cashHandovers)
      .where(whereClause);

    const rows = await db
      .select({
        id: cashHandovers.id,
        deliveryUserId: cashHandovers.deliveryUserId,
        deliveryUserName: users.name,
        managerId: cashHandovers.managerId,
        amount: cashHandovers.amount,
        orderIds: cashHandovers.orderIds,
        verified: cashHandovers.verified,
        notes: cashHandovers.notes,
        createdAt: cashHandovers.createdAt,
      })
      .from(cashHandovers)
      .innerJoin(users, eq(cashHandovers.deliveryUserId, users.id))
      .where(whereClause)
      .orderBy(desc(cashHandovers.createdAt))
      .limit(query.limit)
      .offset(offset);

    const totalCount = Number(total);
    return {
      data: rows,
      pagination: {
        page: query.page,
        limit: query.limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / query.limit),
      },
    };
  },

  async verifyCashHandover(
    id: string,
    input: { verified: boolean; notes?: string },
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    const existing = await db.query.cashHandovers.findFirst({
      where: eq(cashHandovers.id, id),
    });
    if (!existing) throw new NotFoundError('Cash handover record not found');

    const [updated] = await db
      .update(cashHandovers)
      .set({
        verified: input.verified,
        managerId: requestingUser.id,
        notes: input.notes ?? existing.notes,
      })
      .where(eq(cashHandovers.id, id))
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUser.id,
      action: 'cash_handover_verified',
      resourceType: 'cash_handover',
      resourceId: id,
      metadata: {
        amount: existing.amount,
        verified: input.verified,
      },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  },
};
