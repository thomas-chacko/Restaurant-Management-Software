import { and, count, desc, eq, ilike, inArray, sql, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { menuItems, stockMovements, users, auditLogs } from '../models';
import { type AuthUser } from '../types';
import { BadRequestError, NotFoundError } from '../utils';

export type StockMovementType = 'purchase' | 'consumption' | 'waste' | 'adjustment';

export interface RecordStockMovementInput {
  menuItemId: string;
  type: StockMovementType;
  quantity: number;
  reason?: string;
  referenceId?: string;
}

export const StockService = {
  async listStockLevels(query: { page: number; limit: number; search?: string }) {
    const whereClause = query.search
      ? ilike(menuItems.name, `%${query.search}%`)
      : undefined;
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: count() })
      .from(menuItems)
      .where(whereClause);

    const rows = await db
      .select({
        menuItemId: menuItems.id,
        name: menuItems.name,
        isAvailable: menuItems.isAvailable,
        currentStock: sql<number>`COALESCE(SUM(${stockMovements.quantity}), 0)::int`,
        lastMovementAt: sql<Date | null>`MAX(${stockMovements.createdAt})`,
      })
      .from(menuItems)
      .leftJoin(stockMovements, eq(menuItems.id, stockMovements.menuItemId))
      .where(whereClause)
      .groupBy(menuItems.id, menuItems.name, menuItems.isAvailable)
      .orderBy(menuItems.name)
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

  async listLowStock(threshold = 10) {
    const rows = await db
      .select({
        menuItemId: menuItems.id,
        name: menuItems.name,
        isAvailable: menuItems.isAvailable,
        currentStock: sql<number>`COALESCE(SUM(${stockMovements.quantity}), 0)::int`,
      })
      .from(menuItems)
      .leftJoin(stockMovements, eq(menuItems.id, stockMovements.menuItemId))
      .groupBy(menuItems.id, menuItems.name, menuItems.isAvailable)
      .having(sql`COALESCE(SUM(${stockMovements.quantity}), 0) <= ${threshold}`)
      .orderBy(sql`COALESCE(SUM(${stockMovements.quantity}), 0) ASC`);

    return rows;
  },

  async listMovements(query: {
    page: number;
    limit: number;
    menuItemId?: string;
    type?: StockMovementType;
  }) {
    const conditions: SQL[] = [];
    if (query.menuItemId) conditions.push(eq(stockMovements.menuItemId, query.menuItemId));
    if (query.type) conditions.push(eq(stockMovements.type, query.type));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: count() })
      .from(stockMovements)
      .where(whereClause);

    const rows = await db
      .select({
        id: stockMovements.id,
        menuItemId: stockMovements.menuItemId,
        menuItemName: menuItems.name,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        reason: stockMovements.reason,
        referenceId: stockMovements.referenceId,
        createdBy: stockMovements.createdBy,
        createdByName: users.name,
        createdAt: stockMovements.createdAt,
      })
      .from(stockMovements)
      .innerJoin(menuItems, eq(stockMovements.menuItemId, menuItems.id))
      .innerJoin(users, eq(stockMovements.createdBy, users.id))
      .where(whereClause)
      .orderBy(desc(stockMovements.createdAt))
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

  async recordMovement(
    input: RecordStockMovementInput,
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    const item = await db.query.menuItems.findFirst({
      where: eq(menuItems.id, input.menuItemId),
    });
    if (!item) throw new NotFoundError('Menu item not found');

    const [movement] = await db
      .insert(stockMovements)
      .values({
        menuItemId: input.menuItemId,
        type: input.type,
        quantity: input.quantity,
        reason: input.reason ?? null,
        referenceId: input.referenceId ?? null,
        createdBy: requestingUser.id,
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUser.id,
      action: 'stock_movement_recorded',
      resourceType: 'stock_movement',
      resourceId: movement.id,
      metadata: {
        menuItemId: input.menuItemId,
        menuItemName: item.name,
        type: input.type,
        quantity: input.quantity,
      },
      ipAddress: ipAddress ?? null,
    });

    return movement;
  },

  async recordBulkMovements(
    movements: RecordStockMovementInput[],
    requestingUser: AuthUser,
    ipAddress?: string,
  ) {
    const uniqueIds = Array.from(new Set(movements.map((m) => m.menuItemId)));
    const foundItems = await db
      .select({ id: menuItems.id })
      .from(menuItems)
      .where(inArray(menuItems.id, uniqueIds));

    if (foundItems.length !== uniqueIds.length) {
      throw new BadRequestError('One or more menu items were not found');
    }

    const inserted = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(stockMovements)
        .values(
          movements.map((m) => ({
            menuItemId: m.menuItemId,
            type: m.type,
            quantity: m.quantity,
            reason: m.reason ?? null,
            referenceId: m.referenceId ?? null,
            createdBy: requestingUser.id,
          })),
        )
        .returning();

      await tx.insert(auditLogs).values({
        userId: requestingUser.id,
        action: 'stock_bulk_updated',
        resourceType: 'stock_movement',
        metadata: { count: rows.length },
        ipAddress: ipAddress ?? null,
      });

      return rows;
    });

    return inserted;
  },
};
