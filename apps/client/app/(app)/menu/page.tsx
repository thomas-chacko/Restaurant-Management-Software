"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Plus,
  Search,
  UtensilsCrossed,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Modal, ConfirmModal } from "@/components/ui/Modal";
import { formatCurrency } from "@/lib/utils";
import { toast } from "@/components/ui/Toast";

// ── Types ────────────────────────────────────────────────────────────────────

interface Category {
  id: string;
  name: string;
}

interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  categoryId: string;
  categoryName: string;
  imageUrl: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface MenuResponse {
  success: boolean;
  data: MenuItem[];
  pagination: Pagination;
}

interface CategoriesResponse {
  success: boolean;
  data: Category[];
}

// ── Constants ─────────────────────────────────────────────────────────────────

const PAGE_LIMIT = 20;
const API_URL = process.env.NEXT_PUBLIC_API_URL;

// ── Helpers ───────────────────────────────────────────────────────────────────

function VegBadge({ isVeg }: { isVeg: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium">
      <span
        className={`inline-block h-2.5 w-2.5 rounded-full ${isVeg ? "bg-green-500" : "bg-red-500"}`}
      />
      {isVeg ? "Veg" : "Non-Veg"}
    </span>
  );
}

function AvailabilityBadge({ isAvailable }: { isAvailable: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isAvailable ? "bg-green-100 text-green-700" : "bg-zinc-100 text-zinc-500"
      }`}
    >
      {isAvailable ? "Available" : "Unavailable"}
    </span>
  );
}

// ── Pagination Component ──────────────────────────────────────────────────────

function PaginationBar({
  pagination,
  onPageChange,
}: {
  pagination: Pagination;
  onPageChange: (page: number) => void;
}) {
  const { page, totalPages, total, limit } = pagination;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="flex items-center justify-between border-t border-zinc-100 px-5 py-3">
      <p className="text-xs text-zinc-400">
        {total === 0 ? "No results" : `Showing ${from}–${to} of ${total}`}
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
          .reduce<(number | "...")[]>((acc, p, i, arr) => {
            if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("...");
            acc.push(p);
            return acc;
          }, [])
          .map((p, i) =>
            p === "..." ? (
              <span key={`ellipsis-${i}`} className="px-1 text-xs text-zinc-400">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p as number)}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                  p === page
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {p}
              </button>
            )
          )}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ── Image Upload Hook ─────────────────────────────────────────────────────────

function useImageUpload(accessToken: string | null) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploadImage = useCallback(
    async (file: File): Promise<string | null> => {
      setUploading(true);
      setUploadError(null);
      try {
        const formData = new FormData();
        formData.append("image", file);
        const res = await fetch(`${API_URL}/api/upload/image`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken ?? ""}`,
          },
          body: formData,
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            message?: string;
          };
          throw new Error(body.error ?? body.message ?? "Upload failed.");
        }
        const data = (await res.json()) as { success: boolean; data: { url: string } };
        return data.data.url;
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Upload failed.");
        return null;
      } finally {
        setUploading(false);
      }
    },
    [accessToken]
  );

  return { uploading, uploadError, uploadImage, setUploadError };
}

// ── Menu Item Form ─────────────────────────────────────────────────────────────

interface ItemFormState {
  name: string;
  description: string;
  categoryId: string;
  priceRupees: string;
  isVeg: boolean;
  imageUrl: string;
}

const emptyForm: ItemFormState = {
  name: "",
  description: "",
  categoryId: "",
  priceRupees: "",
  isVeg: true,
  imageUrl: "",
};

interface ItemFormProps {
  form: ItemFormState;
  onChange: (f: ItemFormState) => void;
  categories: Category[];
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  loading: boolean;
  error: string | null;
  submitLabel: string;
  accessToken: string | null;
}

function ItemForm({
  form,
  onChange,
  categories,
  onSubmit,
  onCancel,
  loading,
  error,
  submitLabel,
  accessToken,
}: ItemFormProps) {
  const { uploading, uploadError, uploadImage, setUploadError } = useImageUpload(accessToken);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await uploadImage(file);
    if (url) {
      onChange({ ...form, imageUrl: url });
    }
    // Reset the file input so the same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {/* Name */}
      <div>
        <label className="mb-1 block text-xs text-zinc-500">Name</label>
        <input
          type="text"
          required
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
          className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
        />
      </div>

      {/* Description */}
      <div>
        <label className="mb-1 block text-xs text-zinc-500">Description (optional)</label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          className="w-full resize-none rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
        />
      </div>

      {/* Category + Price row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-zinc-500">Category</label>
          <select
            required
            value={form.categoryId}
            onChange={(e) => onChange({ ...form, categoryId: e.target.value })}
            className="w-full cursor-pointer rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
          >
            <option value="">Select category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-zinc-500">Price (₹)</label>
          <input
            type="number"
            required
            min="0"
            step="0.01"
            value={form.priceRupees}
            onChange={(e) => onChange({ ...form, priceRupees: e.target.value })}
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none"
            placeholder="e.g. 250"
          />
        </div>
      </div>

      {/* Veg toggle */}
      <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2">
        <span className="text-sm text-zinc-700">Vegetarian</span>
        <button
          type="button"
          onClick={() => onChange({ ...form, isVeg: !form.isVeg })}
          className={`relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors ${
            form.isVeg ? "bg-green-500" : "bg-red-400"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              form.isVeg ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Image upload */}
      <div>
        <label className="mb-1 block text-xs text-zinc-500">Image (optional)</label>
        {form.imageUrl ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={form.imageUrl}
              alt="Preview"
              className="h-16 w-16 rounded-lg object-cover"
            />
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  setUploadError(null);
                  fileInputRef.current?.click();
                }}
                disabled={uploading}
                className="cursor-pointer text-xs text-zinc-500 underline hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? "Uploading..." : "Change image"}
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...form, imageUrl: "" })}
                className="cursor-pointer text-xs text-red-500 underline hover:text-red-700"
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              fileInputRef.current?.click();
            }}
            disabled={uploading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 px-3 py-4 text-sm text-zinc-400 transition-colors hover:border-zinc-400 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-transparent" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Click to upload image
              </>
            )}
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        {uploadError && <p className="mt-1 text-xs text-red-600">{uploadError}</p>}
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-3 pt-1">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={loading || uploading}
        >
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={loading || uploading}>
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Saving...
            </span>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function MenuPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const [items, setItems] = useState<MenuItem[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Categories for filter dropdown
  const [categories, setCategories] = useState<Category[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [availFilter, setAvailFilter] = useState<"all" | "available" | "unavailable">("all");
  const [page, setPage] = useState(1);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<ItemFormState>(emptyForm);

  // Edit modal
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ItemFormState>(emptyForm);

  // Delete confirm
  const [deleteItem, setDeleteItem] = useState<MenuItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Availability toggle optimistic update
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // ── Fetch categories (once) ───────────────────────────────────────────────

  useEffect(() => {
    apiFetch<CategoriesResponse>("/api/categories")
      .then((res) => setCategories(res.data))
      .catch(() => {/* non-critical */});
  }, []);

  // ── Fetch menu items ───────────────────────────────────────────────────────

  const fetchItems = useCallback(
    async (currentPage = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set("page", String(currentPage));
        params.set("limit", String(PAGE_LIMIT));
        if (search.trim()) params.set("search", search.trim());
        if (categoryFilter) params.set("categoryId", categoryFilter);
        if (vegFilter !== "all") params.set("isVeg", vegFilter === "veg" ? "true" : "false");
        if (availFilter !== "all")
          params.set("isAvailable", availFilter === "available" ? "true" : "false");

        const res = await apiFetch<MenuResponse>(`/api/menu?${params.toString()}`, {
          accessToken,
        });
        setItems(res.data);
        setPagination(res.pagination);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load menu items.");
      } finally {
        setLoading(false);
      }
    },
    [accessToken, search, categoryFilter, vegFilter, availFilter]
  );

  // Reset page when filters change
  useEffect(() => {
    setPage(1); // eslint-disable-line react-hooks/set-state-in-effect
  }, [categoryFilter, vegFilter, availFilter]);

  useEffect(() => {
    if (accessToken) fetchItems(page); // eslint-disable-line react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, page, categoryFilter, vegFilter, availFilter]);

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (accessToken) {
        setPage(1);
        fetchItems(1);
      }
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handlePageChange = (newPage: number) => setPage(newPage);

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);
    try {
      await apiFetch("/api/menu", {
        method: "POST",
        accessToken,
        body: JSON.stringify({
          name: createForm.name.trim(),
          description: createForm.description.trim() || undefined,
          categoryId: createForm.categoryId,
          price: Math.round(parseFloat(createForm.priceRupees) * 100),
          isVeg: createForm.isVeg,
          imageUrl: createForm.imageUrl || undefined,
          isAvailable: true,
        }),
      });
      setCreateOpen(false);
      setCreateForm(emptyForm);
      toast.success("Menu item created.");
      await fetchItems(page);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create item.");
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (item: MenuItem) => {
    setEditItem(item);
    setEditForm({
      name: item.name,
      description: item.description ?? "",
      categoryId: item.categoryId,
      priceRupees: String(item.price / 100),
      isVeg: item.isVeg,
      imageUrl: item.imageUrl ?? "",
    });
    setEditError(null);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setEditError(null);
    setEditLoading(true);
    try {
      await apiFetch(`/api/menu/${editItem.id}`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify({
          name: editForm.name.trim(),
          description: editForm.description.trim() || undefined,
          categoryId: editForm.categoryId,
          price: Math.round(parseFloat(editForm.priceRupees) * 100),
          isVeg: editForm.isVeg,
          imageUrl: editForm.imageUrl || undefined,
        }),
      });
      setEditItem(null);
      toast.success("Menu item updated.");
      await fetchItems(page);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update item.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    setTogglingId(item.id);
    // Optimistic update
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i))
    );
    try {
      await apiFetch(`/api/menu/${item.id}/toggle-availability`, {
        method: "PATCH",
        accessToken,
      });
      toast.success(
        `"${item.name}" marked as ${item.isAvailable ? "unavailable" : "available"}.`
      );
    } catch (err) {
      // Revert on failure
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isAvailable: item.isAvailable } : i))
      );
      toast.error(err instanceof Error ? err.message : "Failed to toggle availability.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    setDeleteLoading(true);
    try {
      await apiFetch(`/api/menu/${deleteItem.id}`, {
        method: "DELETE",
        accessToken,
      });
      toast.success(`"${deleteItem.name}" deleted.`);
      setDeleteItem(null);
      await fetchItems(page);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete item.");
      setDeleteItem(null);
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
          <h1 className="text-xl font-bold text-zinc-900">Menu</h1>
          <p className="text-sm text-zinc-500">{pagination.total} items</p>
        </div>
        <Button
          onClick={() => {
            setCreateError(null);
            setCreateForm(emptyForm);
            setCreateOpen(true);
          }}
          className="gap-2"
        >
          <Plus className="h-4 w-4" />
          Add Menu Item
        </Button>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative min-w-0 flex-1 sm:min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search menu items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 py-2 pl-9 pr-3 text-sm transition-colors focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="cursor-pointer rounded-lg border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-zinc-400 focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={vegFilter}
          onChange={(e) => setVegFilter(e.target.value as "all" | "veg" | "nonveg")}
          className="cursor-pointer rounded-lg border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-zinc-400 focus:outline-none"
        >
          <option value="all">All (Veg/Non-Veg)</option>
          <option value="veg">Veg</option>
          <option value="nonveg">Non-Veg</option>
        </select>
        <select
          value={availFilter}
          onChange={(e) =>
            setAvailFilter(e.target.value as "all" | "available" | "unavailable")
          }
          className="cursor-pointer rounded-lg border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-zinc-400 focus:outline-none"
        >
          <option value="all">All Availability</option>
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
        {loading ? (
          <div className="divide-y divide-zinc-100">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <div className="h-10 w-10 animate-pulse rounded-lg bg-zinc-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-24 animate-pulse rounded bg-zinc-100" />
                </div>
                <div className="h-4 w-16 animate-pulse rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-red-600">{error}</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <UtensilsCrossed className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
            <p className="text-sm text-zinc-400">No menu items found</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="overflow-x-auto">
              <table className="hidden w-full text-sm md:table">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Price</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Availability</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {item.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="h-10 w-10 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="h-10 w-10 shrink-0 rounded-lg bg-zinc-100" />
                          )}
                          <div>
                            <p className="font-medium text-zinc-900">{item.name}</p>
                            {item.description && (
                              <p className="line-clamp-1 max-w-xs text-xs text-zinc-400">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-zinc-600">{item.categoryName}</td>
                      <td className="px-5 py-3.5 font-medium text-zinc-900">
                        {formatCurrency(item.price)}
                      </td>
                      <td className="px-5 py-3.5">
                        <VegBadge isVeg={item.isVeg} />
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => handleToggleAvailability(item)}
                          disabled={togglingId === item.id}
                          className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <AvailabilityBadge isAvailable={item.isAvailable} />
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(item)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteItem(item)}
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
              {items.map((item) => (
                <div key={item.id} className="flex items-start gap-3 px-4 py-4">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-zinc-100" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium text-zinc-900">{item.name}</p>
                    {item.description && (
                      <p className="line-clamp-1 text-xs text-zinc-400">{item.description}</p>
                    )}
                    <p className="text-xs text-zinc-500">{item.categoryName}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-zinc-900">{formatCurrency(item.price)}</span>
                      <VegBadge isVeg={item.isVeg} />
                      <button
                        onClick={() => handleToggleAvailability(item)}
                        disabled={togglingId === item.id}
                        className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <AvailabilityBadge isAvailable={item.isAvailable} />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => openEdit(item)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteItem(item)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <PaginationBar pagination={pagination} onPageChange={handlePageChange} />
          </>
        )}
      </div>

      {/* ── Create Menu Item Modal ────────────────────────────────────────── */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Menu Item"
        description="Create a new menu item"
        className="max-w-lg"
      >
        <ItemForm
          form={createForm}
          onChange={setCreateForm}
          categories={categories}
          onSubmit={handleCreate}
          onCancel={() => setCreateOpen(false)}
          loading={createLoading}
          error={createError}
          submitLabel="Create"
          accessToken={accessToken}
        />
      </Modal>

      {/* ── Edit Menu Item Modal ──────────────────────────────────────────── */}
      <Modal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        title="Edit Menu Item"
        description={editItem?.name}
        className="max-w-lg"
      >
        <ItemForm
          form={editForm}
          onChange={setEditForm}
          categories={categories}
          onSubmit={handleEdit}
          onCancel={() => setEditItem(null)}
          loading={editLoading}
          error={editError}
          submitLabel="Save Changes"
          accessToken={accessToken}
        />
      </Modal>

      {/* ── Delete Confirm ────────────────────────────────────────────────── */}
      <ConfirmModal
        open={!!deleteItem}
        onClose={() => setDeleteItem(null)}
        onConfirm={handleDelete}
        title="Delete Menu Item"
        description={`Are you sure you want to delete "${deleteItem?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteLoading}
      />
    </div>
  );
}
