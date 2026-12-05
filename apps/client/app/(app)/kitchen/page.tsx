"use client";

import { useState, useEffect, useCallback } from "react";
import { ChefHat, CheckCircle2, Clock, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatTime } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

type KitchenStatus = "pending" | "cooking" | "ready";

interface KitchenOrderItem {
  id: string;
  menuItemName: string;
  quantity: number;
  notes: string | null;
}

interface KitchenOrder {
  id: string;
  orderNumber: number;
  type: "dine-in" | "delivery" | "takeaway";
  status: KitchenStatus;
  table: { id: string; tableNumber: string } | null;
  createdByName: string | null;
  notes: string | null;
  version: number;
  items: KitchenOrderItem[];
  createdAt: string;
}

interface OrdersResponse {
  success: boolean;
  data: KitchenOrder[];
}

function KitchenSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-36 animate-pulse rounded-lg bg-zinc-100" />
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 w-24 animate-pulse rounded-full bg-zinc-100" />
            ))}
          </div>
        </div>
        <div className="h-11 w-28 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[1, 2, 3].map((col) => (
          <div key={col} className="space-y-4">
            <div className="h-6 w-36 animate-pulse rounded bg-zinc-100" />
            {[1, 2].map((card) => (
              <div key={card} className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="mb-3 flex justify-between">
                  <div className="h-5 w-24 animate-pulse rounded bg-zinc-100" />
                  <div className="h-4 w-16 animate-pulse rounded bg-zinc-100" />
                </div>
                <div className="mb-3 space-y-2">
                  <div className="h-4 w-full animate-pulse rounded bg-zinc-100" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-100" />
                </div>
                <div className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function KitchenPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canCook =
    user?.role === "admin" || user?.role === "manager" || user?.role === "kitchen";
  const canServe = user?.role === "admin" || user?.role === "manager";

  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchQueue = useCallback(async () => {
    if (!accessToken) return;
    const res = await apiFetch<OrdersResponse>(
      "/api/orders?status=pending,cooking,ready&limit=50",
      { accessToken },
    );
    setOrders(res.data);
    setError(null);
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    apiFetch<OrdersResponse>("/api/orders?status=pending,cooking,ready&limit=50", {
      accessToken,
    })
      .then((res) => {
        if (!cancelled) {
          setOrders(res.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load kitchen queue.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const interval = setInterval(() => {
      apiFetch<OrdersResponse>("/api/orders?status=pending,cooking,ready&limit=50", {
        accessToken,
      })
        .then((res) => {
          if (!cancelled) setOrders(res.data);
        })
        .catch(() => {
          // Keep current queue on transient poll failure
        });
    }, 30000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [accessToken]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchQueue();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to refresh queue.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleStatusChange = async (
    order: KitchenOrder,
    nextStatus: KitchenStatus | "served",
  ) => {
    setUpdatingId(order.id);
    try {
      const res = await apiFetch<{ success: boolean; data: KitchenOrder }>(
        `/api/orders/${order.id}/status`,
        {
          method: "PATCH",
          accessToken,
          body: JSON.stringify({ status: nextStatus, version: order.version }),
        },
      );
      if (nextStatus === "served") {
        setOrders((prev) => prev.filter((o) => o.id !== order.id));
        toast.success(`Order #${order.orderNumber} marked Served.`);
      } else {
        setOrders((prev) => prev.map((o) => (o.id === order.id ? res.data : o)));
        toast.success(
          `Order #${order.orderNumber} moved to ${
            nextStatus === "cooking" ? "Preparing" : "Ready"
          }.`,
        );
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update order.");
      await fetchQueue().catch(() => {});
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return <KitchenSkeleton />;
  }

  const pendingOrders = orders.filter((o) => o.status === "pending");
  const cookingOrders = orders.filter((o) => o.status === "cooking");
  const readyOrders = orders.filter((o) => o.status === "ready");

  const columns: {
    key: KitchenStatus;
    title: string;
    dotClass: string;
    emptyText: string;
    list: KitchenOrder[];
  }[] = [
    {
      key: "pending",
      title: `Ordered (${pendingOrders.length})`,
      dotClass: "bg-blue-500",
      emptyText: "No new orders",
      list: pendingOrders,
    },
    {
      key: "cooking",
      title: `Preparing (${cookingOrders.length})`,
      dotClass: "bg-amber-500",
      emptyText: "No orders in preparation",
      list: cookingOrders,
    },
    {
      key: "ready",
      title: `Ready (${readyOrders.length})`,
      dotClass: "bg-green-500",
      emptyText: "No ready orders",
      list: readyOrders,
    },
  ];

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="mb-3 text-xl font-bold text-zinc-900">Kitchen Queue</h1>
          <div className="flex flex-wrap gap-2">
            <Badge variant="default" className="px-3 py-1.5 text-xs">
              Total: {orders.length}
            </Badge>
            <Badge
              variant="outline"
              className="border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-700"
            >
              Ordered: {pendingOrders.length}
            </Badge>
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-700"
            >
              Preparing: {cookingOrders.length}
            </Badge>
            <Badge
              variant="outline"
              className="border-green-200 bg-green-50 px-3 py-1.5 text-xs text-green-700"
            >
              Ready: {readyOrders.length}
            </Badge>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={handleRefresh}
          disabled={refreshing}
          className="min-h-[44px] cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {columns.map((col) => (
          <div key={col.key}>
            <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-zinc-900">
              <span className={`h-3 w-3 rounded-full ${col.dotClass}`} />
              {col.title}
            </h2>
            <div className="space-y-4">
              {col.list.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 py-12 text-center text-sm text-zinc-400">
                  {col.emptyText}
                </div>
              ) : (
                col.list.map((order) => {
                  const isUpdating = updatingId === order.id;
                  return (
                    <Card key={order.id} className="border-zinc-200 bg-white">
                      <CardContent className="p-4">
                        <div className="mb-3 flex items-start justify-between">
                          <div>
                            <h3 className="text-lg font-bold text-zinc-900">
                              #{order.orderNumber}
                            </h3>
                            <p className="text-xs text-zinc-500">
                              {order.table ? `Table ${order.table.tableNumber}` : order.type}
                              {order.createdByName ? ` · ${order.createdByName}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-zinc-500">
                            <Clock className="h-3.5 w-3.5" />
                            <span>{formatTime(order.createdAt)}</span>
                          </div>
                        </div>

                        <div className="mb-3 space-y-1.5 rounded-lg bg-zinc-50 p-3">
                          {order.items.map((item) => (
                            <div key={item.id} className="text-sm">
                              <span className="font-medium text-zinc-900">
                                {item.quantity}× {item.menuItemName}
                              </span>
                              {item.notes && (
                                <p className="text-xs text-amber-700">Note: {item.notes}</p>
                              )}
                            </div>
                          ))}
                        </div>

                        {order.notes && (
                          <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                            {order.notes}
                          </p>
                        )}

                        {canCook && order.status === "pending" && (
                          <Button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStatusChange(order, "cooking")}
                            className="min-h-[44px] w-full cursor-pointer"
                          >
                            <ChefHat className="h-4 w-4" />
                            {isUpdating ? "Updating..." : "Start Preparing"}
                          </Button>
                        )}

                        {canCook && order.status === "cooking" && (
                          <Button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleStatusChange(order, "ready")}
                            className="min-h-[44px] w-full cursor-pointer bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {isUpdating ? "Updating..." : "Mark Ready"}
                          </Button>
                        )}

                        {order.status === "ready" && (
                          canServe ? (
                            <Button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleStatusChange(order, "served")}
                              variant="outline"
                              className="min-h-[44px] w-full cursor-pointer"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              {isUpdating ? "Updating..." : "Mark Served"}
                            </Button>
                          ) : (
                            <div className="rounded-lg border border-green-200 bg-green-50 py-2.5 text-center text-xs font-medium text-green-700">
                              Ready — Waiting for waiter to serve
                            </div>
                          )
                        )}
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
