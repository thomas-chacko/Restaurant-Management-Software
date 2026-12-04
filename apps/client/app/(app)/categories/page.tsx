"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Plus, Grid3x3, Pencil, Trash2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Modal, ConfirmModal } from "@/components/ui/Modal";
import { formatDateOnly } from "@/lib/utils";
import { toast } from "@/components/ui/Toast";

// ── Types ────────────────────────────────────────────────────────────────────

interface Category {
  id: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

interface CategoriesResponse {
  success: boolean;
  data: Category[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isActive ? "bg-green-100 text-green-700" : "bg-zinc-100 text-zinc-500"
      }`}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function CategoriesPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchingRef = useRef(false);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ name: "", displayOrder: "" });

  // Edit modal
  const [editCategory, setEditCategory] = useState<Category | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", displayOrder: "", isActive: true });

  // Delete confirm
  const [deleteCategory, setDeleteCategory] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    let cancelled = false;
    try {
      const res = await apiFetch<CategoriesResponse>("/api/categories/all", { accessToken });
      if (!cancelled) setCategories(res.data);
    } catch (err) {
      if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load categories.");
    } finally {
      if (!cancelled) setLoading(false);
    }
    return () => { cancelled = true; };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    if (fetchingRef.current) return; // Skip if already fetching
    
    fetchingRef.current = true;
    fetchCategories().finally(() => {
      fetchingRef.current = false;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);
    try {
      const body: { name: string; displayOrder?: number } = { name: createForm.name.trim() };
      if (createForm.displayOrder !== "") {
        body.displayOrder = Number(createForm.displayOrder);
      }
      await apiFetch("/api/categories", {
        method: "POST",
        accessToken,
        body: JSON.stringify(body),
      });
      setCreateOpen(false);
      setCreateForm({ name: "", displayOrder: "" });
      toast.success("Category created successfully.");
      await fetchCategories();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create category.");
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (category: Category) => {
    setEditCategory(category);
    setEditForm({
      name: category.name,
      displayOrder: String(category.displayOrder),
      isActive: category.isActive,
    });
    setEditError(null);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategory) return;
    setEditError(null);
    setEditLoading(true);
    try {
      const body: { name?: string; displayOrder?: number; isActive?: boolean } = {
        name: editForm.name.trim(),
        isActive: editForm.isActive,
      };
      if (editForm.displayOrder !== "") {
        body.displayOrder = Number(editForm.displayOrder);
      }
      await apiFetch(`/api/categories/${editCategory.id}`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify(body),
      });
      setEditCategory(null);
      toast.success("Category updated successfully.");
      await fetchCategories();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update category.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteCategory) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await apiFetch(`/api/categories/${deleteCategory.id}`, {
        method: "DELETE",
        accessToken,
      });
      toast.success(`"${deleteCategory.name}" deleted.`);
      setDeleteCategory(null);
      await fetchCategories();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete category.");
    } finally {
      setDeleteLoading(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-4 md:p-6">
      {/* Page header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Categories</h1>
          <p className="text-sm text-zinc-500">{categories.length} categories</p>
        </div>
        <Button
          onClick={() => {
            setCreateError(null);
            setCreateForm({ name: "", displayOrder: "" });
            setCreateOpen(true);
          }}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
        {loading ? (
          <div className="divide-y divide-zinc-100">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <div className="h-4 w-40 animate-pulse rounded bg-zinc-100" />
                <div className="ml-auto h-4 w-16 animate-pulse rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-red-600">{error}</div>
        ) : categories.length === 0 ? (
          <div className="p-10 text-center">
            <Grid3x3 className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
            <p className="text-sm text-zinc-400">No categories yet</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="overflow-x-auto">
              <table className="hidden w-full text-sm md:table">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Display Order</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Created</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-zinc-50">
                      <td className="px-5 py-3.5 font-medium text-zinc-900">{cat.name}</td>
                      <td className="px-5 py-3.5 text-zinc-600">{cat.displayOrder}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge isActive={cat.isActive} />
                      </td>
                      <td className="px-5 py-3.5 text-zinc-400">{formatDateOnly(cat.createdAt)}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(cat)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteCategory(cat);
                            }}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-zinc-100 md:hidden">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-start justify-between px-4 py-4">
                  <div className="space-y-1">
                    <p className="font-medium text-zinc-900">{cat.name}</p>
                    <p className="text-xs text-zinc-400">Order: {cat.displayOrder}</p>
                    <StatusBadge isActive={cat.isActive} />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(cat)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteCategory(cat);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Create Category Modal ─────────────────────────────────────────── */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Category"
        description="Create a new menu category"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-500">Name</label>
            <input
              type="text"
              required
              value={createForm.name}
              onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-500">Display Order (optional)</label>
            <input
              type="number"
              min="0"
              value={createForm.displayOrder}
              onChange={(e) => setCreateForm((f) => ({ ...f, displayOrder: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
              placeholder="0"
            />
          </div>
          {createError && <p className="text-xs text-red-600">{createError}</p>}
          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setCreateOpen(false)}
              disabled={createLoading}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={createLoading}>
              {createLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Creating...
                </span>
              ) : (
                "Create"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Edit Category Modal ───────────────────────────────────────────── */}
      <Modal
        open={!!editCategory}
        onClose={() => setEditCategory(null)}
        title="Edit Category"
        description={editCategory?.name}
      >
        <form onSubmit={handleEdit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-500">Name</label>
            <input
              type="text"
              required
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-500">Display Order</label>
            <input
              type="number"
              min="0"
              value={editForm.displayOrder}
              onChange={(e) => setEditForm((f) => ({ ...f, displayOrder: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
              placeholder="0"
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2">
            <span className="text-sm text-zinc-700">Active</span>
            <button
              type="button"
              onClick={() => setEditForm((f) => ({ ...f, isActive: !f.isActive }))}
              className={`relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors ${
                editForm.isActive ? "bg-zinc-900" : "bg-zinc-200"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  editForm.isActive ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
          {editError && <p className="text-xs text-red-600">{editError}</p>}
          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setEditCategory(null)}
              disabled={editLoading}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={editLoading}>
              {editLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving...
                </span>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Delete Confirm Modal ──────────────────────────────────────────── */}
      {deleteError ? (
        <Modal
          open={!!deleteCategory}
          onClose={() => {
            setDeleteCategory(null);
            setDeleteError(null);
          }}
          title="Cannot Delete Category"
        >
          <p className="text-sm text-zinc-700">{deleteError}</p>
          <div className="mt-4">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setDeleteCategory(null);
                setDeleteError(null);
              }}
            >
              Close
            </Button>
          </div>
        </Modal>
      ) : (
        <ConfirmModal
          open={!!deleteCategory}
          onClose={() => setDeleteCategory(null)}
          onConfirm={handleDelete}
          title="Delete Category"
          description={`Are you sure you want to delete "${deleteCategory?.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          variant="danger"
          loading={deleteLoading}
        />
      )}
    </div>
  );
}
