"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Users, Plus, Pencil, Trash2, UtensilsCrossed } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal, ConfirmModal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

type TableStatus = "available" | "occupied" | "reserved";

interface TableItem {
  id: string;
  tableNumber: string;
  capacity: number;
  status: TableStatus;
  createdAt: string;
  updatedAt: string;
}

interface TablesResponse {
  success: boolean;
  data: TableItem[];
}

interface TableResponse {
  success: boolean;
  data: TableItem;
}

interface ActiveDineInOrder {
  id: string;
  tableId: string | null;
  total: number;
}

interface ActiveOrdersResponse {
  success: boolean;
  data: ActiveDineInOrder[];
}

const STATUS_BADGE_CLASS: Record<TableStatus, string> = {
  available: "bg-green-100 text-green-800 border-green-200",
  occupied: "bg-red-100 text-red-800 border-red-200",
  reserved: "bg-blue-100 text-blue-800 border-blue-200",
};

const STATUS_CARD_CLASS: Record<TableStatus, string> = {
  available: "bg-green-50/70 hover:bg-green-50 border-green-200",
  occupied: "bg-red-50/70 hover:bg-red-50 border-red-200",
  reserved: "bg-blue-50/70 hover:bg-blue-50 border-blue-200",
};

function TablesSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-44 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-28 animate-pulse rounded-lg bg-zinc-100" />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="mb-2 h-4 w-20 animate-pulse rounded bg-zinc-100" />
            <div className="h-7 w-12 animate-pulse rounded bg-zinc-100" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="h-6 w-16 animate-pulse rounded bg-zinc-100" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-zinc-100" />
            </div>
            <div className="mb-4 h-4 w-24 animate-pulse rounded bg-zinc-100" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TablesPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canManage = user?.role === "admin" || user?.role === "manager";
  const canUpdateStatus = canManage || user?.role === "waiter";

  const [tables, setTables] = useState<TableItem[]>([]);
  const [activeOrders, setActiveOrders] = useState<ActiveDineInOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"all" | TableStatus>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<{
    tableNumber: string;
    capacity: string;
    status: TableStatus;
  }>({ tableNumber: "", capacity: "4", status: "available" });

  // Edit modal
  const [editTable, setEditTable] = useState<TableItem | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    tableNumber: string;
    capacity: string;
    status: TableStatus;
  }>({ tableNumber: "", capacity: "4", status: "available" });

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<TableItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchTables = useCallback(async () => {
    if (!accessToken) return;
    const [tablesRes, ordersRes] = await Promise.all([
      apiFetch<TablesResponse>("/api/tables", { accessToken }),
      apiFetch<ActiveOrdersResponse>(
        "/api/orders?type=dine-in&status=pending,cooking,ready,served&limit=100",
        { accessToken },
      ),
    ]);
    setTables(tablesRes.data);
    setActiveOrders(ordersRes.data);
    setError(null);
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    Promise.all([
      apiFetch<TablesResponse>("/api/tables", { accessToken }),
      apiFetch<ActiveOrdersResponse>(
        "/api/orders?type=dine-in&status=pending,cooking,ready,served&limit=100",
        { accessToken },
      ),
    ])
      .then(([tablesRes, ordersRes]) => {
        if (!cancelled) {
          setTables(tablesRes.data);
          setActiveOrders(ordersRes.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load tables.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const handleStatusChange = async (tableId: string, nextStatus: TableStatus) => {
    setUpdatingId(tableId);
    try {
      const res = await apiFetch<TableResponse>(`/api/tables/${tableId}/status`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify({ status: nextStatus }),
      });
      setTables((prev) => prev.map((t) => (t.id === tableId ? res.data : t)));
      toast.success(`Table ${res.data.tableNumber} marked ${nextStatus}.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update table status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const tableNumber = createForm.tableNumber.trim();
    const capacity = Number(createForm.capacity);
    if (!tableNumber) {
      setCreateError("Table number is required.");
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setCreateError("Capacity must be a whole number of at least 1.");
      return;
    }

    setCreateLoading(true);
    try {
      await apiFetch<TableResponse>("/api/tables", {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          tableNumber,
          capacity,
          status: createForm.status,
        }),
      });
      setCreateOpen(false);
      setCreateForm({ tableNumber: "", capacity: "4", status: "available" });
      toast.success("Table created successfully.");
      await fetchTables();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Failed to create table.");
    } finally {
      setCreateLoading(false);
    }
  };

  const openEditModal = (table: TableItem) => {
    setEditTable(table);
    setEditError(null);
    setEditForm({
      tableNumber: table.tableNumber,
      capacity: String(table.capacity),
      status: table.status,
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTable) return;
    setEditError(null);
    const tableNumber = editForm.tableNumber.trim();
    const capacity = Number(editForm.capacity);
    if (!tableNumber) {
      setEditError("Table number is required.");
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setEditError("Capacity must be a whole number of at least 1.");
      return;
    }

    setEditLoading(true);
    try {
      await apiFetch<TableResponse>(`/api/tables/${editTable.id}`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify({
          tableNumber,
          capacity,
          status: editForm.status,
        }),
      });
      setEditTable(null);
      toast.success("Table updated successfully.");
      await fetchTables();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "Failed to update table.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/api/tables/${deleteTarget.id}`, {
        method: "DELETE",
        accessToken,
      });
      toast.success(`Table ${deleteTarget.tableNumber} deleted.`);
      setDeleteTarget(null);
      await fetchTables();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete table.");
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return <TablesSkeleton />;
  }

  const filteredTables =
    filterStatus === "all" ? tables : tables.filter((t) => t.status === filterStatus);

  const stats = {
    total: tables.length,
    available: tables.filter((t) => t.status === "available").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
  };

  return (
    <div className="p-4 md:p-6">
      {/* Page Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Tables</h1>
          <p className="text-sm text-zinc-500">Manage floor tables and seating status</p>
        </div>
        {canManage && (
          <Button
            type="button"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="min-h-[44px] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Table
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card
          className={`cursor-pointer transition-colors ${
            filterStatus === "all" ? "border-zinc-900 bg-zinc-50" : "hover:border-zinc-300"
          }`}
          onClick={() => setFilterStatus("all")}
        >
          <CardContent className="p-4">
            <div className="mb-1 text-sm text-zinc-500">Total Tables</div>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-colors ${
            filterStatus === "available" ? "border-green-600 bg-green-50/40" : "hover:border-zinc-300"
          }`}
          onClick={() => setFilterStatus("available")}
        >
          <CardContent className="p-4">
            <div className="mb-1 text-sm text-zinc-500">Available</div>
            <div className="text-2xl font-bold text-green-600">{stats.available}</div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-colors ${
            filterStatus === "occupied" ? "border-red-600 bg-red-50/40" : "hover:border-zinc-300"
          }`}
          onClick={() => setFilterStatus("occupied")}
        >
          <CardContent className="p-4">
            <div className="mb-1 text-sm text-zinc-500">Occupied</div>
            <div className="text-2xl font-bold text-red-600">{stats.occupied}</div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-colors ${
            filterStatus === "reserved" ? "border-blue-600 bg-blue-50/40" : "hover:border-zinc-300"
          }`}
          onClick={() => setFilterStatus("reserved")}
        >
          <CardContent className="p-4">
            <div className="mb-1 text-sm text-zinc-500">Reserved</div>
            <div className="text-2xl font-bold text-blue-600">{stats.reserved}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {filteredTables.map((table) => {
          const isUpdating = updatingId === table.id;
          const tableOrders = activeOrders.filter((o) => o.tableId === table.id);
          const tableOrdersTotal = tableOrders.reduce((sum, o) => sum + o.total, 0);
          return (
            <Card key={table.id} className={`transition-colors ${STATUS_CARD_CLASS[table.status]}`}>
              <CardContent className="p-4">
                {/* Table Header */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-zinc-900">{table.tableNumber}</h3>
                  <Badge className={STATUS_BADGE_CLASS[table.status]}>{table.status}</Badge>
                </div>

                {/* Table Info */}
                <div className="mb-3 flex items-center justify-between text-sm text-zinc-600">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    <span>Capacity: {table.capacity}</span>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(table)}
                        aria-label={`Edit ${table.tableNumber}`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/80 hover:text-zinc-900"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(table)}
                        aria-label={`Delete ${table.tableNumber}`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/80 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {tableOrders.length > 0 && (
                  <div className="mb-3 rounded-lg bg-white/80 px-3 py-2 text-xs text-zinc-700">
                    <span className="font-medium">
                      {tableOrders.length} active {tableOrders.length === 1 ? "order" : "orders"}
                    </span>
                    {" · "}
                    <span className="font-semibold text-zinc-900">
                      {formatCurrency(tableOrdersTotal)}
                    </span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="space-y-2">
                  {canUpdateStatus && (
                    <Button
                      type="button"
                      onClick={() => router.push(`/orders/new?tableId=${table.id}`)}
                      className="min-h-[44px] w-full cursor-pointer"
                    >
                      <UtensilsCrossed className="h-4 w-4" />
                      New Order
                    </Button>
                  )}
                  {canUpdateStatus && table.status === "occupied" && (
                    <Button
                      type="button"
                      onClick={() => handleStatusChange(table.id, "available")}
                      disabled={isUpdating}
                      variant="outline"
                      className="min-h-[44px] w-full cursor-pointer"
                    >
                      {isUpdating ? "Updating..." : "Free Table"}
                    </Button>
                  )}
                  {canUpdateStatus && table.status === "reserved" && (
                    <Button
                      type="button"
                      onClick={() => handleStatusChange(table.id, "occupied")}
                      disabled={isUpdating}
                      variant="outline"
                      className="min-h-[44px] w-full cursor-pointer"
                    >
                      {isUpdating ? "Updating..." : "Seat Guests"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredTables.length === 0 && (
        <div className="py-12 text-center text-sm text-zinc-400">
          No tables found
        </div>
      )}

      {/* Create Table Modal */}
      <Modal
        open={createOpen}
        onClose={() => !createLoading && setCreateOpen(false)}
        title="Add Table"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Table Number</label>
            <input
              type="text"
              value={createForm.tableNumber}
              onChange={(e) => setCreateForm((f) => ({ ...f, tableNumber: e.target.value }))}
              placeholder="e.g. T-01"
              disabled={createLoading}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Capacity</label>
              <input
                type="number"
                min={1}
                value={createForm.capacity}
                onChange={(e) => setCreateForm((f) => ({ ...f, capacity: e.target.value }))}
                disabled={createLoading}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Initial Status</label>
              <select
                value={createForm.status}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, status: e.target.value as TableStatus }))
                }
                disabled={createLoading}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
              >
                <option value="available">Available</option>
                <option value="reserved">Reserved</option>
                <option value="occupied">Occupied</option>
              </select>
            </div>
          </div>

          {createError && <p className="text-xs text-red-600">{createError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={createLoading}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createLoading}
              className="min-h-[44px] cursor-pointer"
            >
              {createLoading ? "Creating..." : "Create Table"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Table Modal */}
      <Modal
        open={Boolean(editTable)}
        onClose={() => !editLoading && setEditTable(null)}
        title={`Edit Table ${editTable?.tableNumber ?? ""}`}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">Table Number</label>
            <input
              type="text"
              value={editForm.tableNumber}
              onChange={(e) => setEditForm((f) => ({ ...f, tableNumber: e.target.value }))}
              disabled={editLoading}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Capacity</label>
              <input
                type="number"
                min={1}
                value={editForm.capacity}
                onChange={(e) => setEditForm((f) => ({ ...f, capacity: e.target.value }))}
                disabled={editLoading}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2.5 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Status</label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, status: e.target.value as TableStatus }))
                }
                disabled={editLoading}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
              >
                <option value="available">Available</option>
                <option value="reserved">Reserved</option>
                <option value="occupied">Occupied</option>
              </select>
            </div>
          </div>

          {editError && <p className="text-xs text-red-600">{editError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditTable(null)}
              disabled={editLoading}
              className="min-h-[44px] cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={editLoading}
              className="min-h-[44px] cursor-pointer"
            >
              {editLoading ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => !deleteLoading && setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Table"
        description={`Are you sure you want to delete table ${deleteTarget?.tableNumber ?? ""}?`}
        confirmLabel={deleteLoading ? "Deleting..." : "Delete"}
        variant="danger"
      />
    </div>
  );
}
