"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DollarSign, ShoppingBag, UtensilsCrossed, CheckCircle2, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardPageSkeleton } from "@/components/ui/PageSkeleton";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

interface DashboardData {
  todayRevenue: number;
  activeOrders: number;
  completedToday: number;
  totalTables: number;
  occupiedTables: number;
  pendingHandovers: number;
  lowStockCount: number;
  statusCounts: {
    pending: number;
    cooking: number;
    ready: number;
    served: number;
    assigned: number;
    out_for_delivery: number;
    delivered: number;
  };
  recentOrders: {
    id: string;
    orderNumber: number;
    type: string;
    status: string;
    total: number;
    tableNumber: string | null;
    customerName: string | null;
    riderName: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  last7Days: {
    date: string;
    revenue: number;
    orderCount: number;
  }[];
  byType: {
    type: string;
    orderCount: number;
    activeCount: number;
    revenue: number;
  }[];
}

export default function DashboardPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    apiFetch<{ success: boolean; data: DashboardData }>("/api/reports/dashboard", {
      accessToken,
    })
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  if (loading) {
    return <DashboardPageSkeleton />;
  }

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Dashboard</h1>
          <p className="text-sm text-zinc-500">Live overview of today&apos;s restaurant operations</p>
        </div>
        <Button
          type="button"
          onClick={() => router.push("/orders/new")}
          className="min-h-[44px] cursor-pointer"
        >
          New Order
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                  <span>Today&apos;s Revenue</span>
                  <DollarSign className="h-4 w-4 text-zinc-400" />
                </div>
                <p className="text-2xl font-bold text-zinc-900">
                  {formatCurrency(data.todayRevenue)}
                </p>
              </CardContent>
            </Card>
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                  <span>Active Orders</span>
                  <ShoppingBag className="h-4 w-4 text-zinc-400" />
                </div>
                <p className="text-2xl font-bold text-zinc-900">{data.activeOrders}</p>
              </CardContent>
            </Card>
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                  <span>Completed Today</span>
                  <CheckCircle2 className="h-4 w-4 text-zinc-400" />
                </div>
                <p className="text-2xl font-bold text-zinc-900">{data.completedToday}</p>
              </CardContent>
            </Card>
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
                  <span>Occupied Tables</span>
                  <UtensilsCrossed className="h-4 w-4 text-zinc-400" />
                </div>
                <p className="text-2xl font-bold text-zinc-900">
                  {data.occupiedTables} / {data.totalTables}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Live Operations Strip */}
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => router.push("/kitchen")}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:border-zinc-300"
            >
              <div>
                <p className="text-xs font-medium text-zinc-500">Kitchen Queue</p>
                <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                  {data.statusCounts.pending} Ordered · {data.statusCounts.cooking} Preparing ·{" "}
                  {data.statusCounts.ready} Ready
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => router.push("/delivery")}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:border-zinc-300"
            >
              <div>
                <p className="text-xs font-medium text-zinc-500">Delivery Live</p>
                <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                  {data.statusCounts.assigned} Assigned · {data.statusCounts.out_for_delivery} Out ·{" "}
                  {data.statusCounts.delivered} Delivered
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => router.push("/delivery")}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:border-zinc-300"
            >
              <div>
                <p className="text-xs font-medium text-zinc-500">Pending Cash Handovers</p>
                <p className="mt-0.5 text-sm font-semibold text-zinc-900">
                  {data.pendingHandovers} to verify
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => router.push("/inventory")}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-left transition-colors hover:border-zinc-300"
            >
              <div>
                <p className="text-xs font-medium text-zinc-500">Low Stock Items</p>
                <p
                  className={`mt-0.5 text-sm font-semibold ${
                    data.lowStockCount > 0 ? "text-amber-600" : "text-zinc-900"
                  }`}
                >
                  {data.lowStockCount} items ≤ 10
                </p>
              </div>
            </button>
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            {/* Chart 1: Last 7 Days Revenue */}
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      Last 7 Days Revenue
                    </h2>
                    <p className="text-xs text-zinc-500">Completed orders per day</p>
                  </div>
                </div>
                {(() => {
                  const maxRev = Math.max(...data.last7Days.map((d) => d.revenue), 1);
                  return (
                    <div className="flex h-44 items-end gap-2 pt-4">
                      {data.last7Days.map((day) => {
                        const heightPct =
                          day.revenue > 0 ? Math.max(8, Math.round((day.revenue / maxRev) * 100)) : 4;
                        return (
                          <div
                            key={day.date}
                            className="group flex flex-1 flex-col items-center gap-1.5"
                            title={`${day.date}: ${formatCurrency(day.revenue)} (${day.orderCount} orders)`}
                          >
                            <span className="text-[10px] font-medium text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100">
                              {formatCurrency(day.revenue)}
                            </span>
                            <div className="flex h-28 w-full items-end">
                              <div
                                className={`w-full rounded-t-md transition-all ${
                                  day.revenue > 0
                                    ? "bg-zinc-900 group-hover:bg-zinc-700"
                                    : "bg-zinc-100"
                                }`}
                                style={{ height: `${heightPct}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-zinc-500">{day.date}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </CardContent>
            </Card>

            {/* Chart 2: Revenue by Order Type */}
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <div className="mb-4">
                  <h2 className="text-base font-semibold text-zinc-900">
                    Revenue by Order Type
                  </h2>
                  <p className="text-xs text-zinc-500">Completed orders breakdown</p>
                </div>
                {(() => {
                  const totalTypeRev = data.byType.reduce((s, r) => s + r.revenue, 0);
                  const types = ["dine-in", "takeaway", "delivery"];
                  const map = new Map(data.byType.map((r) => [r.type, r]));
                  return (
                    <div className="space-y-4 pt-2">
                      {types.map((t) => {
                        const row = map.get(t) ?? {
                          type: t,
                          orderCount: 0,
                          activeCount: 0,
                          revenue: 0,
                        };
                        const pct =
                          totalTypeRev > 0 ? Math.round((row.revenue / totalTypeRev) * 100) : 0;
                        return (
                          <div key={t} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium capitalize text-zinc-700">
                                {t} ({row.orderCount} completed
                                {row.activeCount > 0 ? ` · ${row.activeCount} active` : ""})
                              </span>
                              <span className="font-semibold text-zinc-900">
                                {formatCurrency(row.revenue)} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                              <div
                                className="h-full rounded-full bg-zinc-900 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </div>

          <Card className="border-zinc-200 bg-white">
            <CardContent className="p-5">
              <h2 className="mb-4 text-base font-semibold text-zinc-900">Recent Orders</h2>
              <div className="divide-y divide-zinc-100">
                {data.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    onClick={() => router.push("/orders")}
                    className="flex cursor-pointer items-center justify-between py-3 transition-colors hover:bg-zinc-50"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900">
                          #{order.orderNumber}
                        </span>
                        <Badge variant="outline" className="capitalize">
                          {order.type}
                        </Badge>
                        <Badge variant="secondary" className="capitalize">
                          {order.status.replace(/_/g, " ")}
                        </Badge>
                        {order.tableNumber && (
                          <span className="text-xs text-zinc-500">
                            Table {order.tableNumber}
                          </span>
                        )}
                        {order.customerName && (
                          <span className="text-xs text-zinc-500">{order.customerName}</span>
                        )}
                        {order.riderName && (
                          <Badge className="bg-sky-50 text-sky-700 border-sky-200">
                            Rider: {order.riderName}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {formatDate(order.updatedAt)}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-zinc-900">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                ))}
                {data.recentOrders.length === 0 && (
                  <p className="py-8 text-center text-sm text-zinc-400">No orders yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
