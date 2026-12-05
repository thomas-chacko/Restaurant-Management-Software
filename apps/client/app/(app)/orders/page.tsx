"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  UtensilsCrossed,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

type OrderStatus =
  | "pending"
  | "cooking"
  | "ready"
  | "served"
  | "assigned"
  | "out_for_delivery"
  | "delivered"
  | "completed"
  | "cancelled"
  | "voided";

interface OrderItem {
  id: string;
  menuItemId: string;
  menuItemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes: string | null;
}

interface OrderTable {
  id: string;
  tableNumber: string;
  capacity: number;
  status: string;
}

interface OrderRecord {
  id: string;
  orderNumber: number;
  type: "dine-in" | "delivery" | "takeaway";
  status: OrderStatus;
  tableId: string | null;
  table: OrderTable | null;
  customerName: string | null;
  customerPhone: string | null;
  customerAddress: string | null;
  createdByName: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string | null;
  version: number;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface OrdersResponse {
  success: boolean;
  data: OrderRecord[];
  pagination: Pagination;
}

const STATUS_META: Record<OrderStatus, { label: string; badgeClass: string }> = {
  pending: { label: "Ordered", badgeClass: "bg-blue-100 text-blue-800 border-blue-200" },
  cooking: { label: "Preparing", badgeClass: "bg-amber-100 text-amber-800 border-amber-200" },
  ready: { label: "Ready", badgeClass: "bg-green-100 text-green-800 border-green-200" },
  served: { label: "Served", badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  assigned: { label: "Assigned", badgeClass: "bg-sky-100 text-sky-800 border-sky-200" },
  out_for_delivery: {
    label: "Out for Delivery",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  delivered: { label: "Delivered", badgeClass: "bg-green-100 text-green-800 border-green-200" },
  completed: { label: "Done", badgeClass: "bg-zinc-900 text-white border-zinc-900" },
  cancelled: { label: "Cancelled", badgeClass: "bg-red-100 text-red-800 border-red-200" },
  voided: { label: "Voided", badgeClass: "bg-red-100 text-red-800 border-red-200" },
};

function OrdersSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-48 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="h-11 flex-1 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-11 w-40 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 animate-pulse rounded-lg bg-zinc-100" />
                <div className="space-y-2">
                  <div className="h-5 w-24 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-32 animate-pulse rounded bg-zinc-100" />
                </div>
              </div>
              <div className="h-6 w-20 animate-pulse rounded bg-zinc-100" />
            </div>
            <div className="mb-4 h-12 w-full animate-pulse rounded-lg bg-zinc-100" />
            <div className="space-y-2">
              <div className="h-4 w-full animate-pulse rounded bg-zinc-100" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersContent() {
  const router = useRouter();

  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canCreate =
    user?.role === "admin" || user?.role === "manager" || user?.role === "waiter";
  const canManage = user?.role === "admin" || user?.role === "manager";
  const canServe = canCreate;

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [refetching, setRefetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRecord | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  // Debounce search 400ms and reset page
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildOrdersUrl = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: "20",
      });
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);
      return `/api/orders?${params.toString()}`;
    },
    [typeFilter, statusFilter, debouncedSearch],
  );

  // Fetch orders in single effect
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    apiFetch<OrdersResponse>(buildOrdersUrl(page), { accessToken })
      .then((res) => {
        if (!cancelled) {
          setOrders(res.data);
          setPagination(res.pagination);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load orders.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setInitialLoading(false);
          setRefetching(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, page, buildOrdersUrl]);

  const reloadOrders = useCallback(async () => {
    if (!accessToken) return;
    setRefetching(true);
    try {
      const res = await apiFetch<OrdersResponse>(buildOrdersUrl(page), { accessToken });
      setOrders(res.data);
      setPagination(res.pagination);
      setError(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to refresh orders.");
    } finally {
      setRefetching(false);
    }
  }, [accessToken, buildOrdersUrl, page]);

  const handleStatusUpdate = async (order: OrderRecord, nextStatus: OrderStatus) => {
    setUpdatingId(order.id);
    try {
      const res = await apiFetch<{ success: boolean; data: OrderRecord }>(
        `/api/orders/${order.id}/status`,
        {
          method: "PATCH",
          accessToken,
          body: JSON.stringify({ status: nextStatus, version: order.version }),
        },
      );
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.data : o)));
      toast.success(`Order #${order.orderNumber} marked ${STATUS_META[nextStatus].label}.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update order status.");
      await reloadOrders();
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await handleStatusUpdate(cancelTarget, "cancelled");
      setCancelTarget(null);
    } finally {
      setCancelLoading(false);
    }
  };

  if (initialLoading) {
    return <OrdersSkeleton />;
  }

  return (
    <div className="p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Orders</h1>
          <p className="text-sm text-zinc-500">
            Create dine-in, takeaway, and delivery orders
          </p>
        </div>
        {canCreate && (
          <Button
            type="button"
            onClick={() => router.push("/orders/new")}
            className="min-h-[44px] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Order
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by order #..."
            className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => {
            setRefetching(true);
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none"
        >
          <option value="all">All Types</option>
          <option value="dine-in">Dine-In</option>
          <option value="takeaway">Takeaway</option>
          <option value="delivery">Delivery</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setRefetching(true);
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Ordered</option>
          <option value="cooking">Preparing</option>
          <option value="ready">Ready</option>
          <option value="served">Served</option>
          <option value="completed">Done</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Orders Grid */}
      <div className={refetching ? "opacity-60 transition-opacity" : ""}>
        <div className="grid gap-4 lg:grid-cols-2">
          {orders.map((order) => {
            const meta = STATUS_META[order.status] ?? STATUS_META.pending;
            const isUpdating = updatingId === order.id;

            return (
              <Card key={order.id} className="overflow-hidden border-zinc-200 bg-white">
                <div className="p-4 md:p-5">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold text-white">
                        #{order.orderNumber}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={meta.badgeClass}>{meta.label}</Badge>
                          <Badge variant="outline" className="text-xs capitalize">
                            {order.type}
                          </Badge>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600">
                            <MapPin className="h-3.5 w-3.5" />
                            {order.type === "dine-in"
                              ? order.table?.tableNumber ?? "Table"
                              : order.customerName ?? "Customer"}
                            {order.createdByName ? ` · ${order.createdByName}` : ""}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{formatDate(order.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                    <p className="text-lg font-bold text-zinc-900">
                      {formatCurrency(order.total)}
                    </p>
                  </div>

                  {/* Items */}
                  <div className="mb-4 space-y-1.5 rounded-lg bg-zinc-50 p-3">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-medium text-zinc-900">
                            {item.quantity}× {item.menuItemName}
                          </span>
                          {item.notes && (
                            <p className="text-xs text-zinc-500">Note: {item.notes}</p>
                          )}
                        </div>
                        <span className="shrink-0 font-medium text-zinc-700">
                          {formatCurrency(item.totalPrice)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.notes && (
                    <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Order note: {order.notes}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-3">
                    {canManage &&
                      (order.status === "pending" ||
                        order.status === "cooking" ||
                        order.status === "ready") && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isUpdating}
                          onClick={() => setCancelTarget(order)}
                          className="min-h-[44px] cursor-pointer text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <XCircle className="h-4 w-4" />
                          Cancel
                        </Button>
                      )}
                    {canServe && order.type === "dine-in" && order.status === "ready" && (
                      <Button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleStatusUpdate(order, "served")}
                        className="min-h-[44px] cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isUpdating ? "Updating..." : "Mark Served"}
                      </Button>
                    )}
                    {canManage &&
                      ((order.type === "dine-in" && order.status === "served") ||
                        (order.type === "takeaway" && order.status === "ready")) && (
                        <Button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleStatusUpdate(order, "completed")}
                          className="min-h-[44px] cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {isUpdating ? "Completing..." : "Mark Done"}
                        </Button>
                      )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {orders.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 rounded-full bg-zinc-100 p-4">
              <UtensilsCrossed className="h-8 w-8 text-zinc-400" />
            </div>
            <p className="text-sm font-medium text-zinc-700">No dine-in orders found</p>
            <p className="text-xs text-zinc-500">
              Create a new dine-in order or adjust your filters
            </p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
          <p className="text-xs text-zinc-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() => {
                setRefetching(true);
                setPage((p) => p - 1);
              }}
              className="min-h-[44px] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => {
                setRefetching(true);
                setPage((p) => p + 1);
              }}
              className="min-h-[44px] cursor-pointer"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Cancel Order Confirm Modal */}
      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => !cancelLoading && setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Order"
        description={`Are you sure you want to cancel order #${cancelTarget?.orderNumber ?? ""}?`}
        confirmLabel={cancelLoading ? "Cancelling..." : "Cancel Order"}
        variant="danger"
      />
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<OrdersSkeleton />}>
      <OrdersContent />
    </Suspense>
  );
}
