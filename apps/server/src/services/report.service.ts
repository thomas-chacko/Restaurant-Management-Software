import { and, count, desc, eq, gte, inArray, lte, notInArray, sql, type SQL } from 'drizzle-orm';
import { db } from '../db';
import {
  orders,
  orderItems,
  tables,
  deliveryAssignments,
  users,
  cashHandovers,
  stockMovements,
  menuItems,
} from '../models';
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

    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      [todayRevenueRow],
      [activeOrdersRow],
      [completedTodayRow],
      [tablesTotalRow],
      [tablesOccupiedRow],
      recentOrders,
      dailyRows,
      byType,
      activeByType,
      activeStatusRows,
      [pendingHandoversRow],
      lowStockRows,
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
          tableId: orders.tableId,
          customerName: orders.customerName,
          createdAt: orders.createdAt,
          updatedAt: orders.updatedAt,
        })
        .from(orders)
        .orderBy(desc(orders.updatedAt))
        .limit(10),
      db
        .select({
          day: sql<string>`TO_CHAR(${orders.completedAt}, 'YYYY-MM-DD')`,
          revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
          orderCount: count(),
        })
        .from(orders)
        .where(
          and(
            eq(orders.status, ORDER_STATUS.COMPLETED),
            gte(orders.completedAt, sevenDaysAgo),
          ),
        )
        .groupBy(sql`TO_CHAR(${orders.completedAt}, 'YYYY-MM-DD')`),
      db
        .select({
          type: orders.type,
          orderCount: count(),
          revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)::int`,
        })
        .from(orders)
        .where(eq(orders.status, ORDER_STATUS.COMPLETED))
        .groupBy(orders.type),
      db
        .select({
          type: orders.type,
          activeCount: count(),
        })
        .from(orders)
        .where(notInArray(orders.status, TERMINAL_STATUSES))
        .groupBy(orders.type),
      db
        .select({
          status: orders.status,
          count: count(),
        })
        .from(orders)
        .where(notInArray(orders.status, TERMINAL_STATUSES))
        .groupBy(orders.status),
      db
        .select({ count: count() })
        .from(cashHandovers)
        .where(eq(cashHandovers.verified, false)),
      db
        .select({ menuItemId: menuItems.id })
        .from(menuItems)
        .leftJoin(stockMovements, eq(menuItems.id, stockMovements.menuItemId))
        .groupBy(menuItems.id)
        .having(sql`COALESCE(SUM(${stockMovements.quantity}), 0) <= 10`),
    ]);

    const recentIds = recentOrders.map((o) => o.id);
    const recentTableIds = Array.from(
      new Set(recentOrders.map((o) => o.tableId).filter((id): id is string => Boolean(id))),
    );

    const [recentTables, recentAssignments] = await Promise.all([
      recentTableIds.length > 0
        ? db
            .select({ id: tables.id, tableNumber: tables.tableNumber })
            .from(tables)
            .where(inArray(tables.id, recentTableIds))
        : Promise.resolve([]),
      recentIds.length > 0
        ? db
            .select({
              orderId: deliveryAssignments.orderId,
              riderName: users.name,
            })
            .from(deliveryAssignments)
            .innerJoin(users, eq(deliveryAssignments.deliveryUserId, users.id))
            .where(
              and(
                inArray(deliveryAssignments.orderId, recentIds),
                eq(deliveryAssignments.isActive, true),
              ),
            )
        : Promise.resolve([]),
    ]);

    const tableMap = new Map(recentTables.map((t) => [t.id, t.tableNumber]));
    const riderMap = new Map(recentAssignments.map((a) => [a.orderId, a.riderName]));
    const activeTypeMap = new Map(activeByType.map((r) => [r.type, Number(r.activeCount)]));
    const completedTypeMap = new Map(
      byType.map((r) => [r.type, { orderCount: Number(r.orderCount), revenue: Number(r.revenue) }]),
    );
    const statusMap: Record<string, number> = {};
    for (const row of activeStatusRows) {
      statusMap[row.status] = Number(row.count);
    }

    const dailyMap = new Map(
      dailyRows.map((r) => [
        r.day,
        { revenue: Number(r.revenue), orderCount: Number(r.orderCount) },
      ]),
    );

    const last7Days: { date: string; revenue: number; orderCount: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const key = `${yyyy}-${mm}-${dd}`;
      const match = dailyMap.get(key);
      last7Days.push({
        date: `${dd}/${mm}`,
        revenue: match?.revenue ?? 0,
        orderCount: match?.orderCount ?? 0,
      });
    }

    return {
      todayRevenue: Number(todayRevenueRow?.revenue ?? 0),
      activeOrders: Number(activeOrdersRow?.count ?? 0),
      completedToday: Number(completedTodayRow?.count ?? 0),
      totalTables: Number(tablesTotalRow?.count ?? 0),
      occupiedTables: Number(tablesOccupiedRow?.count ?? 0),
      pendingHandovers: Number(pendingHandoversRow?.count ?? 0),
      lowStockCount: lowStockRows.length,
      statusCounts: {
        pending: statusMap.pending ?? 0,
        cooking: statusMap.cooking ?? 0,
        ready: statusMap.ready ?? 0,
        served: statusMap.served ?? 0,
        assigned: statusMap.assigned ?? 0,
        out_for_delivery: statusMap.out_for_delivery ?? 0,
        delivered: statusMap.delivered ?? 0,
      },
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        type: o.type,
        status: o.status,
        total: o.total,
        tableNumber: o.tableId ? (tableMap.get(o.tableId) ?? null) : null,
        customerName: o.customerName,
        riderName: riderMap.get(o.id) ?? null,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      })),
      last7Days,
      byType: (['dine-in', 'takeaway', 'delivery'] as const).map((t) => ({
        type: t,
        orderCount: completedTypeMap.get(t)?.orderCount ?? 0,
        activeCount: activeTypeMap.get(t) ?? 0,
        revenue: completedTypeMap.get(t)?.revenue ?? 0,
      })),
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
