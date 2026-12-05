"use client";

import { useState, useEffect, useCallback } from "react";
import { Package, Plus, Search, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

interface StockItem {
  menuItemId: string;
  name: string;
  isAvailable: boolean;
  currentStock: number;
  lastMovementAt: string | null;
}

interface StockMovement {
  id: string;
  menuItemId: string;
  menuItemName: string;
  type: "purchase" | "consumption" | "waste" | "adjustment";
  quantity: number;
  reason: string | null;
  createdByName: string;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function InventorySkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-32 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-48 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-36 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl border border-zinc-200 bg-white" />
        ))}
      </div>
    </div>
  );
}

export default function InventoryPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canEdit = user?.role === "admin" || user?.role === "manager";

  const [tab, setTab] = useState<"levels" | "movements">("levels");
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [initialLoading, setInitialLoading] = useState(true);
  const [refetching, setRefetching] = useState(false);

  // Record movement modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [movementType, setMovementType] = useState<"purchase" | "waste" | "adjustment">(
    "purchase",
  );
  const [quantityInput, setQuantityInput] = useState("");
  const [reasonInput, setReasonInput] = useState("");
  const [saving, setSaving] = useState(false);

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
      if (tab === "levels") {
        if (debouncedSearch) params.set("search", debouncedSearch);
        return `/api/stock?${params.toString()}`;
      }
      return `/api/stock/movements?${params.toString()}`;
    },
    [tab, debouncedSearch],
  );

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    apiFetch<{ success: boolean; data: unknown[]; pagination: Pagination }>(buildUrl(page), {
      accessToken,
    })
      .then((res) => {
        if (!cancelled) {
          if (tab === "levels") {
            setStockItems(res.data as StockItem[]);
          } else {
            setMovements(res.data as StockMovement[]);
          }
          setPagination(res.pagination);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load inventory.");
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
  }, [accessToken, page, tab, buildUrl]);

  const reload = useCallback(async () => {
    if (!accessToken) return;
    setRefetching(true);
    try {
      const res = await apiFetch<{ success: boolean; data: unknown[]; pagination: Pagination }>(
        buildUrl(page),
        { accessToken },
      );
      if (tab === "levels") {
        setStockItems(res.data as StockItem[]);
      } else {
        setMovements(res.data as StockMovement[]);
      }
      setPagination(res.pagination);
    } finally {
      setRefetching(false);
    }
  }, [accessToken, buildUrl, page, tab]);

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawQty = Number(quantityInput);
    if (!selectedItemId || !Number.isInteger(rawQty) || rawQty === 0) {
      toast.error("Select an item and enter a non-zero whole quantity.");
      return;
    }

    const signedQty =
      movementType === "purchase"
        ? Math.abs(rawQty)
        : movementType === "waste"
        ? -Math.abs(rawQty)
        : rawQty;

    setSaving(true);
    try {
      await apiFetch("/api/stock/movements", {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          menuItemId: selectedItemId,
          type: movementType,
          quantity: signedQty,
          ...(reasonInput.trim().length >= 5 ? { reason: reasonInput.trim() } : {}),
        }),
      });
      toast.success("Stock movement recorded.");
      setModalOpen(false);
      setQuantityInput("");
      setReasonInput("");
      await reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to record movement.");
    } finally {
      setSaving(false);
    }
  };

  if (initialLoading) {
    return <InventorySkeleton />;
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Inventory & Stock</h1>
          <p className="text-sm text-zinc-500">
            Track movement-based stock levels and adjustments
          </p>
        </div>
        {canEdit && (
          <Button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[44px] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Record Movement
          </Button>
        )}
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setRefetching(true);
              setTab("levels");
              setPage(1);
            }}
            className={`min-h-[44px] cursor-pointer rounded-lg px-4 text-sm font-medium transition-colors ${
              tab === "levels"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
            }`}
          >
            Stock Levels
          </button>
          <button
            type="button"
            onClick={() => {
              setRefetching(true);
              setTab("movements");
              setPage(1);
            }}
            className={`min-h-[44px] cursor-pointer rounded-lg px-4 text-sm font-medium transition-colors ${
              tab === "movements"
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
            }`}
          >
            Movement History
          </button>
        </div>

        {tab === "levels" && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search menu items..."
              className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      <div className={`overflow-hidden rounded-xl border border-zinc-200 bg-white ${refetching ? "opacity-60" : ""}`}>
        {tab === "levels" ? (
          <div className="divide-y divide-zinc-100">
            {stockItems.map((item) => (
              <div
                key={item.menuItemId}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-100">
                    <Package className="h-5 w-5 text-zinc-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">{item.name}</p>
                    <p className="text-xs text-zinc-500">
                      {item.lastMovementAt
                        ? `Updated: ${formatDate(item.lastMovementAt)}`
                        : "No movements yet"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {item.currentStock <= 10 && (
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      Low Stock
                    </Badge>
                  )}
                  <span className="min-w-[4rem] text-right text-base font-bold text-zinc-900">
                    {item.currentStock}
                  </span>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSelectedItemId(item.menuItemId);
                        setModalOpen(true);
                      }}
                      className="min-h-[44px] cursor-pointer"
                    >
                      Adjust
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {stockItems.length === 0 && (
              <p className="py-12 text-center text-sm text-zinc-400">No items found</p>
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {movements.map((m) => (
              <div
                key={m.id}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-zinc-900">{m.menuItemName}</p>
                    <Badge variant="outline" className="capitalize">
                      {m.type}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {m.createdByName} · {formatDate(m.createdAt)}
                    {m.reason ? ` · ${m.reason}` : ""}
                  </p>
                </div>
                <span
                  className={`text-base font-bold ${
                    m.quantity >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                </span>
              </div>
            ))}
            {movements.length === 0 && (
              <p className="py-12 text-center text-sm text-zinc-400">No movements recorded</p>
            )}
          </div>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
          <p className="text-xs text-zinc-500">
            Page {pagination.page} of {pagination.totalPages}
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

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title="Record Stock Movement"
      >
        <form onSubmit={handleRecordMovement} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Menu Item</label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none"
            >
              <option value="">Select item...</option>
              {stockItems.map((i) => (
                <option key={i.menuItemId} value={i.menuItemId}>
                  {i.name} (Current: {i.currentStock})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Type</label>
              <select
                value={movementType}
                onChange={(e) =>
                  setMovementType(e.target.value as "purchase" | "waste" | "adjustment")
                }
                className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm focus:border-zinc-400 focus:outline-none"
              >
                <option value="purchase">Purchase (+)</option>
                <option value="waste">Waste (-)</option>
                <option value="adjustment">Adjustment (+/-)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Quantity</label>
              <input
                type="number"
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                placeholder="e.g. 20"
                className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Reason (Optional, min 5 chars)
            </label>
            <input
              type="text"
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder="e.g. Morning stock purchase"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="min-h-[44px] cursor-pointer">
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
