import { and, count, desc, eq, gte, lte, notInArray, sql, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { orders, orderItems, tables } from '../models';
import { ORDER_STATUS, type OrderStatus } from '../constants';

const TERMINAL_STATUSES: OrderStatus[] = [
  ORDER_STATUS.COMPLETED,
  ORDER_STATUS.CANCELLED,
  ORDER_STATUS.VOIDED,
];

export const ReportService = {
  async getDashboardStats() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      [todayRevenueRow],
      [activeOrdersRow],
      [completedTodayRow],
      [tablesTotalRow],
      [tablesOccupiedRow],
      recentOrders,
    ] = await Promise.all([
      db
        .select({
          revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
        })
        .from(orders)
        .where(
          and(
            eq(orders.status, ORDER_STATUS.COMPLETED),
            gte(orders.completedAt, startOfToday),
          ),
        ),
      db
        .select({ count: count() })
        .from(orders)
        .where(notInArray(orders.status, TERMINAL_STATUSES)),
      db
        .select({ count: count() })
        .from(orders)
        .where(
          and(
            eq(orders.status, ORDER_STATUS.COMPLETED),
            gte(orders.completedAt, startOfToday),
          ),
        ),
      db.select({ count: count() }).from(tables),
      db.select({ count: count() }).from(tables).where(eq(tables.status, 'occupied')),
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          type: orders.type,
          status: orders.status,
          total: orders.total,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .orderBy(desc(orders.createdAt))
        .limit(10),
    ]);

    return {
      todayRevenue: Number(todayRevenueRow?.revenue ?? 0),
      activeOrders: Number(activeOrdersRow?.count ?? 0),
      completedToday: Number(completedTodayRow?.count ?? 0),
      totalTables: Number(tablesTotalRow?.count ?? 0),
      occupiedTables: Number(tablesOccupiedRow?.count ?? 0),
      recentOrders,
    };
  },

  async getSalesReport(query: { from?: Date; to?: Date }) {
    const conditions: SQL[] = [eq(orders.status, ORDER_STATUS.COMPLETED)];
    if (query.from) conditions.push(gte(orders.completedAt, query.from));
    if (query.to) conditions.push(lte(orders.completedAt, query.to));
    const whereClause = and(...conditions);

    const [[summary], byType, byPaymentMethod] = await Promise.all([
      db
        .select({
          totalRevenue: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
          totalSubtotal: sql<number>`COALESCE(SUM(${orders.subtotal}), 0)::int`,
          totalDiscount: sql<number>`COALESCE(SUM(${orders.discount}), 0)::int`,
          totalTax: sql<number>`COALESCE(SUM(${orders.tax}), 0)::int`,
          orderCount: count(),
        })
        .from(orders)
        .where(whereClause),
      db
        .select({
          type: orders.type,
          orderCount: count(),
          revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
        })
        .from(orders)
        .where(whereClause)
        .groupBy(orders.type),
      db
        .select({
          paymentMethod: orders.paymentMethod,
          orderCount: count(),
          revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
        })
        .from(orders)
        .where(whereClause)
        .groupBy(orders.paymentMethod),
    ]);

    return {
      summary: {
        totalRevenue: Number(summary?.totalRevenue ?? 0),
        totalSubtotal: Number(summary?.totalSubtotal ?? 0),
        totalDiscount: Number(summary?.totalDiscount ?? 0),
        totalTax: Number(summary?.totalTax ?? 0),
        orderCount: Number(summary?.orderCount ?? 0),
      },
      byType,
      byPaymentMethod,
    };
  },

  async getTopItemsReport(query: { from?: Date; to?: Date; limit: number }) {
    const conditions: SQL[] = [eq(orders.status, ORDER_STATUS.COMPLETED)];
    if (query.from) conditions.push(gte(orders.completedAt, query.from));
    if (query.to) conditions.push(lte(orders.completedAt, query.to));

    const rows = await db
      .select({
        menuItemId: orderItems.menuItemId,
        menuItemName: orderItems.menuItemName,
        quantitySold: sql<number>`COALESCE(SUM(${orderItems.quantity}), 0)::int`,
        revenue: sql<number>`COALESCE(SUM(${orderItems.totalPrice}), 0)::int`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(...conditions))
      .groupBy(orderItems.menuItemId, orderItems.menuItemName)
      .orderBy(desc(sql`SUM(${orderItems.quantity})`))
      .limit(query.limit);

    return rows;
  },
};
