"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, CreditCard, Tag, Ban, Printer, ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

type PaymentMethod = "cash" | "card" | "upi" | "online";

interface BillOrder {
  id: string;
  orderNumber: number;
  type: "dine-in" | "takeaway" | "delivery";
  status: string;
  table: { id: string; tableNumber: string } | null;
  customerName: string | null;
  subtotal: number;
  discount: number;
  discountReason: string | null;
  tax: number;
  total: number;
  paymentMethod: PaymentMethod | null;
  paymentStatus: string | null;
  version: number;
  items: { id: string; menuItemName: string; quantity: number; totalPrice: number }[];
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface TaxSettings {
  taxEnabled: boolean;
  taxRatePercent: number;
  gstNumber: string | null;
  restaurantName: string | null;
  invoiceFooter: string | null;
}

function BillingSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-32 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-white p-4" />
        ))}
      </div>
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl border border-zinc-200 bg-white p-5" />
        ))}
      </div>
    </div>
  );
}

export default function BillingPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "admin";
  const canBill = user?.role === "admin" || user?.role === "manager";

  const [orders, setOrders] = useState<BillOrder[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [initialLoading, setInitialLoading] = useState(true);
  const [refetching, setRefetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statusGroup, setStatusGroup] = useState<"billable" | "completed" | "all">("billable");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [payingId, setPayingId] = useState<string | null>(null);

  // Discount modal
  const [discountOrder, setDiscountOrder] = useState<BillOrder | null>(null);
  const [discountRupees, setDiscountRupees] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [discountLoading, setDiscountLoading] = useState(false);

  // Void modal
  const [voidOrder, setVoidOrder] = useState<BillOrder | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidLoading, setVoidLoading] = useState(false);

  // Print receipt modal
  const [printOrder, setPrintOrder] = useState<BillOrder | null>(null);
  const [taxSettings, setTaxSettings] = useState<TaxSettings>({
    taxEnabled: true,
    taxRatePercent: 5,
    gstNumber: null,
    restaurantName: null,
    invoiceFooter: "Thank you for dining with us!",
  });

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    apiFetch<{ success: boolean; data: TaxSettings }>("/api/settings/tax", { accessToken })
      .then((res) => {
        if (!cancelled) setTaxSettings(res.data);
      })
      .catch(() => {
        // Keep defaults if settings fail to load
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildUrl = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: "20",
      });
      if (statusGroup === "billable") {
        params.set("status", "served,delivered,ready");
      } else if (statusGroup === "completed") {
        params.set("status", "completed");
      }
      if (debouncedSearch) params.set("search", debouncedSearch);
      return `/api/orders?${params.toString()}`;
    },
    [statusGroup, debouncedSearch],
  );

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    apiFetch<{ success: boolean; data: BillOrder[]; pagination: Pagination }>(buildUrl(page), {
      accessToken,
    })
      .then((res) => {
        if (!cancelled) {
          setOrders(res.data);
          setPagination(res.pagination);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load bills.");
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
  }, [accessToken, page, buildUrl]);

  const reload = useCallback(async () => {
    if (!accessToken) return;
    setRefetching(true);
    try {
      const res = await apiFetch<{ success: boolean; data: BillOrder[]; pagination: Pagination }>(
        buildUrl(page),
        { accessToken },
      );
      setOrders(res.data);
      setPagination(res.pagination);
      setError(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to refresh bills.");
    } finally {
      setRefetching(false);
    }
  }, [accessToken, buildUrl, page]);

  const handlePayment = async (order: BillOrder, paymentMethod: PaymentMethod) => {
    setPayingId(order.id);
    try {
      await apiFetch(`/api/orders/${order.id}/payment`, {
        method: "POST",
        accessToken,
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ paymentMethod, version: order.version }),
      });
      toast.success(`Order #${order.orderNumber} paid via ${paymentMethod.toUpperCase()}.`);
      await reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Payment failed.");
    } finally {
      setPayingId(null);
    }
  };

  const handleApplyDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountOrder) return;
    const paise = Math.round(Number(discountRupees) * 100);
    if (!Number.isFinite(paise) || paise < 0) {
      toast.error("Enter a valid discount amount.");
      return;
    }
    if (discountReason.trim().length < 5) {
      toast.error("Reason must be at least 5 characters.");
      return;
    }

    setDiscountLoading(true);
    try {
      await apiFetch(`/api/orders/${discountOrder.id}/discount`, {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          discountAmount: paise,
          discountReason: discountReason.trim(),
          version: discountOrder.version,
        }),
      });
      toast.success("Discount applied.");
      setDiscountOrder(null);
      setDiscountRupees("");
      setDiscountReason("");
      await reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to apply discount.");
    } finally {
      setDiscountLoading(false);
    }
  };

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidOrder) return;
    if (voidReason.trim().length < 5) {
      toast.error("Reason must be at least 5 characters.");
      return;
    }

    setVoidLoading(true);
    try {
      await apiFetch(`/api/orders/${voidOrder.id}/void`, {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          reason: voidReason.trim(),
          version: voidOrder.version,
        }),
      });
      toast.success(`Order #${voidOrder.orderNumber} voided.`);
      setVoidOrder(null);
      setVoidReason("");
      await reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to void order.");
    } finally {
      setVoidLoading(false);
    }
  };

  if (initialLoading) {
    return <BillingSkeleton />;
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-zinc-900">Billing & Payments</h1>
        <p className="text-sm text-zinc-500">
          Apply discounts, collect payments, and manage invoices
        </p>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by order # or customer..."
            className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <select
          value={statusGroup}
          onChange={(e) => {
            setRefetching(true);
            setStatusGroup(e.target.value as "billable" | "completed" | "all");
            setPage(1);
          }}
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
        >
          <option value="billable">Ready to Bill</option>
          <option value="completed">Paid / Completed</option>
          <option value="all">All Orders</option>
        </select>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className={`space-y-4 ${refetching ? "opacity-60 transition-opacity" : ""}`}>
        {orders.map((order) => {
          const isPaid = order.paymentStatus === "paid" || order.status === "completed";
          const isBillable =
            (order.type === "dine-in" && order.status === "served") ||
            (order.type === "takeaway" && order.status === "ready") ||
            (order.type === "delivery" && order.status === "delivered");
          const isBusy = payingId === order.id;

          return (
            <Card key={order.id} className="border-zinc-200 bg-white">
              <CardContent className="p-4 md:p-5">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-zinc-900">#{order.orderNumber}</h3>
                      <Badge variant="outline" className="capitalize">
                        {order.type}
                      </Badge>
                      <Badge
                        className={
                          isPaid
                            ? "bg-green-100 text-green-800 border-green-200"
                            : "bg-amber-100 text-amber-800 border-amber-200"
                        }
                      >
                        {order.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      {order.table ? `Table ${order.table.tableNumber}` : order.customerName ?? "Customer"}
                      {" · "}
                      {formatDate(order.createdAt)}
                      {order.paymentMethod ? ` · Paid via ${order.paymentMethod.toUpperCase()}` : ""}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xl font-bold text-zinc-900">
                      {formatCurrency(order.total)}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Sub: {formatCurrency(order.subtotal)} · Tax: {formatCurrency(order.tax)}
                      {order.discount > 0 ? ` · Disc: -${formatCurrency(order.discount)}` : ""}
                    </p>
                  </div>
                </div>

                {canBill && (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setPrintOrder(order)}
                      className="min-h-[44px] cursor-pointer"
                    >
                      <Printer className="h-4 w-4" />
                      Print Bill
                    </Button>
                    {!isPaid &&
                      order.status !== "cancelled" &&
                      order.status !== "voided" && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setDiscountOrder(order);
                            setDiscountRupees(String(order.discount / 100 || ""));
                            setDiscountReason(order.discountReason ?? "");
                          }}
                          className="min-h-[44px] cursor-pointer"
                        >
                          <Tag className="h-4 w-4" />
                          Discount
                        </Button>
                      )}

                    {isBillable && (
                      <>
                        {(["cash", "card", "upi"] as const).map((method) => (
                          <Button
                            key={method}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePayment(order, method)}
                            className="min-h-[44px] cursor-pointer uppercase"
                          >
                            <CreditCard className="h-4 w-4" />
                            {isBusy ? "..." : `Pay ${method}`}
                          </Button>
                        ))}
                      </>
                    )}

                    {isAdmin && order.status === "completed" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setVoidOrder(order);
                          setVoidReason("");
                        }}
                        className="min-h-[44px] cursor-pointer text-red-600 hover:bg-red-50"
                      >
                        <Ban className="h-4 w-4" />
                        Void
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

        {orders.length === 0 && (
          <div className="py-12 text-center text-sm text-zinc-400">No bills found</div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
          <p className="text-xs text-zinc-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} bills)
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

      {/* Discount Modal */}
      <Modal
        open={Boolean(discountOrder)}
        onClose={() => !discountLoading && setDiscountOrder(null)}
        title={`Apply Discount — #${discountOrder?.orderNumber ?? ""}`}
      >
        <form onSubmit={handleApplyDiscount} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Discount Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={discountRupees}
              onChange={(e) => setDiscountRupees(e.target.value)}
              placeholder="e.g. 50"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Reason</label>
            <input
              type="text"
              value={discountReason}
              onChange={(e) => setDiscountReason(e.target.value)}
              placeholder="e.g. Staff / Regular customer discount"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDiscountOrder(null)}
              disabled={discountLoading}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={discountLoading} className="min-h-[44px] cursor-pointer">
              {discountLoading ? "Applying..." : "Apply Discount"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Void Modal */}
      <Modal
        open={Boolean(voidOrder)}
        onClose={() => !voidLoading && setVoidOrder(null)}
        title={`Void Order — #${voidOrder?.orderNumber ?? ""}`}
      >
        <form onSubmit={handleVoid} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Void Reason</label>
            <input
              type="text"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Reason for voiding completed bill"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setVoidOrder(null)}
              disabled={voidLoading}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={voidLoading}
              className="min-h-[44px] cursor-pointer"
            >
              {voidLoading ? "Voiding..." : "Void Order"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receipt Preview & Print Modal */}
      <Modal
        open={Boolean(printOrder)}
        onClose={() => setPrintOrder(null)}
        title={`Bill Receipt — #${printOrder?.orderNumber ?? ""}`}
      >
        {printOrder && (
          <div className="space-y-4">
            <div className="print-receipt rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 font-mono text-xs text-zinc-900">
              <div className="mb-3 border-b border-dashed border-zinc-300 pb-3 text-center">
                <p className="text-sm font-bold uppercase">
                  {taxSettings.restaurantName || "Restaurant"}
                </p>
                {taxSettings.gstNumber && (
                  <p className="mt-0.5 text-[11px] text-zinc-600">
                    GSTIN: {taxSettings.gstNumber}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-zinc-500">
                  Order #{printOrder.orderNumber} · {printOrder.type.toUpperCase()}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {printOrder.table
                    ? `Table ${printOrder.table.tableNumber}`
                    : printOrder.customerName ?? "Customer"}{" "}
                  · {formatDate(printOrder.createdAt)}
                </p>
              </div>

              <div className="mb-3 space-y-1.5 border-b border-dashed border-zinc-300 pb-3">
                <div className="flex justify-between font-semibold text-zinc-600">
                  <span>Item</span>
                  <span>Amount</span>
                </div>
                {printOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      {item.quantity}x {item.menuItemName}
                    </span>
                    <span className="shrink-0">{formatCurrency(item.totalPrice)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 border-b border-dashed border-zinc-300 pb-3">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(printOrder.subtotal)}</span>
                </div>
                {printOrder.discount > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Discount</span>
                    <span>-{formatCurrency(printOrder.discount)}</span>
                  </div>
                )}
                {printOrder.tax > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>GST ({taxSettings.taxRatePercent}%)</span>
                    <span>{formatCurrency(printOrder.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-sm font-bold">
                  <span>TOTAL</span>
                  <span>{formatCurrency(printOrder.total)}</span>
                </div>
              </div>

              <div className="pt-3 text-center text-[11px] text-zinc-600">
                <p className="font-semibold uppercase">
                  {printOrder.paymentStatus === "paid" || printOrder.status === "completed"
                    ? `PAID (${printOrder.paymentMethod?.toUpperCase() ?? "PAID"})`
                    : "PAYMENT PENDING"}
                </p>
                {taxSettings.invoiceFooter && (
                  <p className="mt-1">{taxSettings.invoiceFooter}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPrintOrder(null)}
                className="min-h-[44px] cursor-pointer"
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
