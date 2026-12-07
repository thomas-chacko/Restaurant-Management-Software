"use client";

import { useState, useEffect, useCallback } from "react";
import { Truck, MapPin, Phone, UserCheck, Banknote, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

interface Rider {
  id: string;
  name: string;
  phone: string;
  activeDeliveries: number;
}

interface DeliveryOrder {
  id: string;
  orderNumber: number;
  status: string;
  customerName: string | null;
  customerPhone: string | null;
  customerAddress: string | null;
  total: number;
  assignment: {
    deliveryUserId: string;
    riderName: string;
    assignedAt: string;
    pickedUpAt: string | null;
    deliveredAt: string | null;
  } | null;
  createdAt: string;
}

interface CashHandover {
  id: string;
  deliveryUserId: string;
  deliveryUserName: string;
  amount: number;
  orderIds: string[];
  verified: boolean;
  notes: string | null;
  createdAt: string;
}

function DeliverySkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-36 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 flex gap-2">
        <div className="h-11 w-32 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-11 w-36 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 animate-pulse rounded-xl border border-zinc-200 bg-white p-5" />
        ))}
      </div>
    </div>
  );
}

export default function DeliveryPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canAssign = user?.role === "admin" || user?.role === "manager";
  const isDelivery = user?.role === "delivery";

  const [tab, setTab] = useState<"orders" | "handovers">("orders");
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [handovers, setHandovers] = useState<CashHandover[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Assign modal
  const [assignOrder, setAssignOrder] = useState<DeliveryOrder | null>(null);
  const [selectedRiderId, setSelectedRiderId] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);

  // Cash handover modal
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [handoverAmountRupees, setHandoverAmountRupees] = useState("");
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [handoverNotes, setHandoverNotes] = useState("");
  const [handoverLoading, setHandoverLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    const [ordersRes, handoversRes, ridersRes] = await Promise.all([
      apiFetch<{ success: boolean; data: DeliveryOrder[] }>("/api/delivery/orders?limit=50", {
        accessToken,
      }),
      apiFetch<{ success: boolean; data: CashHandover[] }>(
        "/api/delivery/cash-handover?limit=50",
        { accessToken },
      ),
      canAssign
        ? apiFetch<{ success: boolean; data: Rider[] }>("/api/delivery/riders", {
            accessToken,
          })
        : Promise.resolve({ success: true, data: [] as Rider[] }),
    ]);
    setOrders(ordersRes.data);
    setHandovers(handoversRes.data);
    setRiders(ridersRes.data);
    setError(null);
  }, [accessToken, canAssign]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    Promise.all([
      apiFetch<{ success: boolean; data: DeliveryOrder[] }>("/api/delivery/orders?limit=50", {
        accessToken,
      }),
      apiFetch<{ success: boolean; data: CashHandover[] }>(
        "/api/delivery/cash-handover?limit=50",
        { accessToken },
      ),
      canAssign
        ? apiFetch<{ success: boolean; data: Rider[] }>("/api/delivery/riders", {
            accessToken,
          })
        : Promise.resolve({ success: true, data: [] as Rider[] }),
    ])
      .then(([ordersRes, handoversRes, ridersRes]) => {
        if (!cancelled) {
          setOrders(ordersRes.data);
          setHandovers(handoversRes.data);
          setRiders(ridersRes.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load delivery data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, canAssign]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrder || !selectedRiderId) return;
    setAssignLoading(true);
    try {
      await apiFetch("/api/delivery/assign", {
        method: "POST",
        accessToken,
        body: JSON.stringify({ orderId: assignOrder.id, deliveryUserId: selectedRiderId }),
      });
      toast.success(`Rider assigned to #${assignOrder.orderNumber}.`);
      setAssignOrder(null);
      setSelectedRiderId("");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to assign rider.");
    } finally {
      setAssignLoading(false);
    }
  };

  const handleDeliveryStatus = async (orderId: string, payload: { pickedUp?: boolean; delivered?: boolean }) => {
    setBusyId(orderId);
    try {
      await apiFetch(`/api/delivery/${orderId}/status`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify(payload),
      });
      toast.success(payload.delivered ? "Marked as delivered." : "Marked out for delivery.");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(handoverAmountRupees) * 100);
    if (!Number.isFinite(amount) || amount < 0) {
      toast.error("Enter a valid amount.");
      return;
    }
    if (selectedOrderIds.length === 0) {
      toast.error("Select at least one delivered order.");
      return;
    }

    setHandoverLoading(true);
    try {
      await apiFetch("/api/delivery/cash-handover", {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          amount,
          orderIds: selectedOrderIds,
          ...(handoverNotes.trim() ? { notes: handoverNotes.trim() } : {}),
        }),
      });
      toast.success("Cash handover submitted.");
      setHandoverOpen(false);
      setHandoverAmountRupees("");
      setSelectedOrderIds([]);
      setHandoverNotes("");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit cash handover.");
    } finally {
      setHandoverLoading(false);
    }
  };

  const handleVerifyHandover = async (id: string) => {
    setBusyId(id);
    try {
      await apiFetch(`/api/delivery/cash-handover/${id}/verify`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify({ verified: true }),
      });
      toast.success("Cash handover verified.");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <DeliverySkeleton />;
  }

  const deliveredOrders = orders.filter((o) => o.status === "delivered");

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Delivery Management</h1>
          <p className="text-sm text-zinc-500">
            Assign riders, track deliveries, and reconcile COD cash
          </p>
        </div>
        {(isDelivery || canAssign) && (
          <Button
            type="button"
            onClick={() => setHandoverOpen(true)}
            className="min-h-[44px] cursor-pointer"
          >
            <Banknote className="h-4 w-4" />
            Submit Cash Handover
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-2">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`min-h-[44px] cursor-pointer rounded-lg px-4 text-sm font-medium transition-colors ${
            tab === "orders"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          Deliveries ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("handovers")}
          className={`min-h-[44px] cursor-pointer rounded-lg px-4 text-sm font-medium transition-colors ${
            tab === "handovers"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
          }`}
        >
          Cash Handovers ({handovers.length})
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === "orders" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {orders.map((order) => {
            const isBusy = busyId === order.id;
            return (
              <Card key={order.id} className="border-zinc-200 bg-white">
                <CardContent className="p-4 md:p-5">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-bold text-zinc-900">#{order.orderNumber}</h3>
                        <Badge variant="outline" className="capitalize">
                          {order.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">{formatDate(order.createdAt)}</p>
                    </div>
                    <p className="text-lg font-bold text-zinc-900">
                      {formatCurrency(order.total)}
                    </p>
                  </div>

                  <div className="mb-4 space-y-1.5 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700">
                    <p className="font-medium text-zinc-900">{order.customerName ?? "Customer"}</p>
                    {order.customerPhone && (
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5" />
                        {order.customerPhone}
                      </p>
                    )}
                    {order.customerAddress && (
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{order.customerAddress}</span>
                      </p>
                    )}
                    {order.assignment && (
                      <p className="flex items-center gap-1.5 font-medium text-zinc-900">
                        <Truck className="h-3.5 w-3.5" />
                        Rider: {order.assignment.riderName}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap justify-end gap-2">
                    {canAssign && (order.status === "ready" || order.status === "assigned") && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setAssignOrder(order);
                          setSelectedRiderId(order.assignment?.deliveryUserId ?? "");
                        }}
                        className="min-h-[44px] cursor-pointer"
                      >
                        <UserCheck className="h-4 w-4" />
                        {order.assignment ? "Reassign Rider" : "Assign Rider"}
                      </Button>
                    )}

                    {order.status === "assigned" && (
                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeliveryStatus(order.id, { pickedUp: true })}
                        className="min-h-[44px] cursor-pointer"
                      >
                        <Truck className="h-4 w-4" />
                        {isBusy ? "Updating..." : "Picked Up"}
                      </Button>
                    )}

                    {order.status === "out_for_delivery" && (
                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeliveryStatus(order.id, { delivered: true })}
                        className="min-h-[44px] cursor-pointer bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isBusy ? "Updating..." : "Mark Delivered"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {orders.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-zinc-400">
              No delivery orders found
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {handovers.map((h) => (
            <Card key={h.id} className="border-zinc-200 bg-white">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{h.deliveryUserName}</p>
                    <Badge
                      className={
                        h.verified
                          ? "bg-green-100 text-green-800 border-green-200"
                          : "bg-amber-100 text-amber-800 border-amber-200"
                      }
                    >
                      {h.verified ? "Verified" : "Pending Verification"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {h.orderIds.length} orders · {formatDate(h.createdAt)}
                    {h.notes ? ` · ${h.notes}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-zinc-900">
                    {formatCurrency(h.amount)}
                  </span>
                  {canAssign && !h.verified && (
                    <Button
                      type="button"
                      disabled={busyId === h.id}
                      onClick={() => handleVerifyHandover(h.id)}
                      className="min-h-[44px] cursor-pointer"
                    >
                      {busyId === h.id ? "Verifying..." : "Verify"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {handovers.length === 0 && (
            <div className="py-12 text-center text-sm text-zinc-400">
              No cash handovers recorded
            </div>
          )}
        </div>
      )}

      {/* Assign Rider Modal */}
      <Modal
        open={Boolean(assignOrder)}
        onClose={() => !assignLoading && setAssignOrder(null)}
        title={`Assign Rider — #${assignOrder?.orderNumber ?? ""}`}
      >
        <form onSubmit={handleAssign} className="space-y-4">
          {riders.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              No active delivery riders found. Go to <strong>Users → Add Staff</strong> and create an active user with the <strong>Delivery</strong> role.
            </p>
          ) : (
            <select
              value={selectedRiderId}
              onChange={(e) => setSelectedRiderId(e.target.value)}
              className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none"
            >
              <option value="">Select delivery rider...</option>
              {riders.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.activeDeliveries} active)
                </option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignOrder(null)}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={assignLoading || !selectedRiderId}
              className="min-h-[44px] cursor-pointer"
            >
              {assignLoading ? "Assigning..." : "Assign"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cash Handover Modal */}
      <Modal
        open={handoverOpen}
        onClose={() => !handoverLoading && setHandoverOpen(false)}
        title="Submit Cash Handover"
      >
        <form onSubmit={handleSubmitHandover} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Amount Collected (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={handoverAmountRupees}
              onChange={(e) => setHandoverAmountRupees(e.target.value)}
              placeholder="e.g. 1250"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Delivered Orders
            </label>
            <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-zinc-200 p-2">
              {deliveredOrders.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-400">
                  No delivered orders available
                </p>
              ) : (
                deliveredOrders.map((o) => {
                  const checked = selectedOrderIds.includes(o.id);
                  return (
                    <label
                      key={o.id}
                      className="flex cursor-pointer items-center justify-between rounded p-2 text-xs hover:bg-zinc-50"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedOrderIds((prev) =>
                              e.target.checked
                                ? [...prev, o.id]
                                : prev.filter((id) => id !== o.id),
                            );
                          }}
                          className="h-4 w-4 cursor-pointer"
                        />
                        #{o.orderNumber} · {o.customerName ?? "Customer"}
                      </span>
                      <span className="font-semibold">{formatCurrency(o.total)}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              placeholder="Shift handover notes"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setHandoverOpen(false)}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={handoverLoading} className="min-h-[44px] cursor-pointer">
              {handoverLoading ? "Submitting..." : "Submit"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
