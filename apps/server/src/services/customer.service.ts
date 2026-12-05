import { and, count, desc, eq, ilike, isNotNull, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { orders } from '../models';

export const CustomerService = {
  async listCustomers(query: { page: number; limit: number; search?: string }) {
    const conditions = [isNotNull(orders.customerPhone)];
    if (query.search) {
      const term = `%${query.search}%`;
      conditions.push(
        or(
          ilike(orders.customerName, term),
          ilike(orders.customerPhone, term),
        )!,
      );
    }

    const whereClause = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({
        total: sql<number>`COUNT(DISTINCT ${orders.customerPhone})::int`,
      })
      .from(orders)
      .where(whereClause);

    const rows = await db
      .select({
        phone: orders.customerPhone,
        name: sql<string | null>`MAX(${orders.customerName})`,
        address: sql<string | null>`MAX(${orders.customerAddress})`,
        totalOrders: count(),
        totalSpent: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
        lastOrderAt: sql<Date>`MAX(${orders.createdAt})`,
      })
      .from(orders)
      .where(whereClause)
      .groupBy(orders.customerPhone)
      .orderBy(desc(sql`MAX(${orders.createdAt})`))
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

  async getCustomerOrders(phone: string, query: { page: number; limit: number }) {
    const whereClause = eq(orders.customerPhone, phone);
    const offset = (query.page - 1) * query.limit;

    const [{ total }] = await db
      .select({ total: count() })
      .from(orders)
      .where(whereClause);

    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        type: orders.type,
        status: orders.status,
        total: orders.total,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(whereClause)
      .orderBy(desc(orders.createdAt))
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
};
