import { eq, asc, and, notInArray, count } from 'drizzle-orm';
import { db } from '../db';
import { tables, orders, auditLogs } from '../models';
import { NotFoundError, ConflictError, BadRequestError } from '../utils/errors';

export type TableStatus = 'available' | 'occupied' | 'reserved';

export interface CreateTableInput {
  tableNumber: string;
  capacity: number;
  status?: TableStatus;
}

export interface UpdateTableInput {
  tableNumber?: string;
  capacity?: number;
  status?: TableStatus;
}

export const TableService = {
  async listTables(status?: TableStatus) {
    const query = db.select().from(tables);
    if (status) {
      return query.where(eq(tables.status, status)).orderBy(asc(tables.tableNumber));
    }
    return query.orderBy(asc(tables.tableNumber));
  },

  async getTableById(id: string) {
    const table = await db.query.tables.findFirst({
      where: eq(tables.id, id),
    });
    if (!table) throw new NotFoundError('Table not found');
    return table;
  },

  async createTable(
    input: CreateTableInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.tables.findFirst({
      where: eq(tables.tableNumber, input.tableNumber),
    });
    if (existing) throw new ConflictError('Table number already in use');

    const [table] = await db
      .insert(tables)
      .values({
        tableNumber: input.tableNumber,
        capacity: input.capacity,
        status: input.status ?? 'available',
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'table_created',
      resourceType: 'table',
      resourceId: table.id,
      metadata: {
        tableNumber: table.tableNumber,
        capacity: table.capacity,
        status: table.status,
      },
      ipAddress: ipAddress ?? null,
    });

    return table;
  },

  async updateTable(
    id: string,
    input: UpdateTableInput,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.tables.findFirst({
      where: eq(tables.id, id),
    });
    if (!existing) throw new NotFoundError('Table not found');

    if (input.tableNumber && input.tableNumber !== existing.tableNumber) {
      const conflict = await db.query.tables.findFirst({
        where: eq(tables.tableNumber, input.tableNumber),
      });
      if (conflict) throw new ConflictError('Table number already in use');
    }

    const updateFields: Partial<typeof tables.$inferInsert> = {
      updatedAt: new Date(),
    };
    const changes: Record<string, { old: unknown; new: unknown }> = {};

    if (input.tableNumber !== undefined) {
      updateFields.tableNumber = input.tableNumber;
      if (input.tableNumber !== existing.tableNumber) {
        changes.tableNumber = { old: existing.tableNumber, new: input.tableNumber };
      }
    }
    if (input.capacity !== undefined) {
      updateFields.capacity = input.capacity;
      if (input.capacity !== existing.capacity) {
        changes.capacity = { old: existing.capacity, new: input.capacity };
      }
    }
    if (input.status !== undefined) {
      updateFields.status = input.status;
      if (input.status !== existing.status) {
        changes.status = { old: existing.status, new: input.status };
      }
    }

    const [updated] = await db
      .update(tables)
      .set(updateFields)
      .where(eq(tables.id, id))
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'table_updated',
      resourceType: 'table',
      resourceId: id,
      metadata: { tableNumber: existing.tableNumber, changes },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  },

  async updateTableStatus(
    id: string,
    status: TableStatus,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.tables.findFirst({
      where: eq(tables.id, id),
    });
    if (!existing) throw new NotFoundError('Table not found');

    const [updated] = await db
      .update(tables)
      .set({ status, updatedAt: new Date() })
      .where(eq(tables.id, id))
      .returning();

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'table_status_updated',
      resourceType: 'table',
      resourceId: id,
      metadata: {
        tableNumber: existing.tableNumber,
        changes: { status: { old: existing.status, new: status } },
      },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  },

  async deleteTable(
    id: string,
    requestingUserId: string,
    ipAddress?: string,
  ) {
    const existing = await db.query.tables.findFirst({
      where: eq(tables.id, id),
    });
    if (!existing) throw new NotFoundError('Table not found');

    const [{ activeOrderCount }] = await db
      .select({ activeOrderCount: count() })
      .from(orders)
      .where(
        and(
          eq(orders.tableId, id),
          notInArray(orders.status, ['completed', 'cancelled', 'voided']),
        ),
      );

    if (Number(activeOrderCount) > 0) {
      throw new BadRequestError('Cannot delete table with active orders');
    }

    await db.delete(tables).where(eq(tables.id, id));

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'table_deleted',
      resourceType: 'table',
      resourceId: id,
      metadata: { tableNumber: existing.tableNumber },
      ipAddress: ipAddress ?? null,
    });
  },
};
