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
  recentOrders: {
    id: string;
    orderNumber: number;
    type: string;
    status: string;
    total: number;
    createdAt: string;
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
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900">
                          #{order.orderNumber}
                        </span>
                        <Badge variant="outline" className="capitalize">
                          {order.type}
                        </Badge>
                        <Badge variant="secondary" className="capitalize">
                          {order.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {formatDate(order.createdAt)}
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
