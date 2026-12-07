"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

type OrderType = "dine-in" | "takeaway" | "delivery";

interface TableOption {
  id: string;
  tableNumber: string;
  capacity: number;
  status: "available" | "occupied" | "reserved";
}

interface CategoryOption {
  id: string;
  name: string;
  displayOrder: number;
}

interface MenuItemOption {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  isVeg: boolean;
}

interface TaxSettings {
  taxEnabled: boolean;
  taxRatePercent: number;
}

interface CartItem {
  menuItem: MenuItemOption;
  quantity: number;
  notes: string;
}

function NewOrderSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-6 w-40 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="h-11 w-48 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-zinc-200 bg-white p-4" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-xl border border-zinc-200 bg-white p-4 lg:col-span-4" />
      </div>
    </div>
  );
}

function NewOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTableId = searchParams.get("tableId") ?? "";

  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const canReadStock = user?.role === "admin" || user?.role === "manager";

  const [tables, setTables] = useState<TableOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItemOption[]>([]);
  const [stockMap, setStockMap] = useState<Record<string, number>>({});
  const [taxSettings, setTaxSettings] = useState<TaxSettings>({
    taxEnabled: true,
    taxRatePercent: 5,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [orderType, setOrderType] = useState<OrderType>("dine-in");
  const [selectedTableId, setSelectedTableId] = useState(initialTableId);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);

  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    Promise.all([
      apiFetch<{ success: boolean; data: TableOption[] }>("/api/tables", { accessToken }),
      apiFetch<{ success: boolean; data: CategoryOption[] }>("/api/categories", { accessToken }),
      apiFetch<{ success: boolean; data: MenuItemOption[] }>(
        "/api/menu?isAvailable=true&limit=100",
        { accessToken },
      ),
      apiFetch<{ success: boolean; data: TaxSettings }>("/api/settings/tax", { accessToken }),
      canReadStock
        ? apiFetch<{
            success: boolean;
            data: { menuItemId: string; currentStock: number }[];
          }>("/api/stock?limit=100", { accessToken })
        : Promise.resolve({
            success: true,
            data: [] as { menuItemId: string; currentStock: number }[],
          }),
    ])
      .then(([tablesRes, categoriesRes, menuRes, taxRes, stockRes]) => {
        if (!cancelled) {
          setTables(tablesRes.data);
          setCategories(categoriesRes.data);
          setMenuItems(menuRes.data);
          setTaxSettings(taxRes.data);
          const nextStockMap: Record<string, number> = {};
          for (const row of stockRes.data) {
            nextStockMap[row.menuItemId] = row.currentStock;
          }
          setStockMap(nextStockMap);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load menu data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, canReadStock]);

  const updateCartQty = (item: MenuItemOption, delta: number) => {
    setCart((prev) => {
      const current = prev[item.id];
      const nextQty = (current?.quantity ?? 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return {
        ...prev,
        [item.id]: {
          menuItem: item,
          quantity: nextQty,
          notes: current?.notes ?? "",
        },
      };
    });
  };

  const removeFromCart = (menuItemId: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[menuItemId];
      return copy;
    });
  };

  const updateItemNotes = (menuItemId: string, notes: string) => {
    setCart((prev) => {
      const current = prev[menuItemId];
      if (!current) return prev;
      return {
        ...prev,
        [menuItemId]: { ...current, notes },
      };
    });
  };

  const cartEntries = Object.values(cart);
  const totalItems = cartEntries.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotal = cartEntries.reduce(
    (sum, entry) => sum + entry.menuItem.price * entry.quantity,
    0,
  );
  const estimatedTax =
    taxSettings.taxEnabled && taxSettings.taxRatePercent > 0
      ? Math.round((subtotal * taxSettings.taxRatePercent) / 100)
      : 0;
  const total = subtotal + estimatedTax;

  const selectedTable = tables.find((t) => t.id === selectedTableId);

  const filteredItems = menuItems.filter((item) => {
    const matchCategory =
      selectedCategoryId === "all" || item.categoryId === selectedCategoryId;
    const matchVeg = !vegOnly || item.isVeg;
    const matchSearch =
      !searchQuery.trim() ||
      item.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchCategory && matchVeg && matchSearch;
  });

  const handlePlaceOrder = async () => {
    if (cartEntries.length === 0) {
      toast.error("Please add at least one item to the cart.");
      return;
    }
    if (orderType === "dine-in" && !selectedTableId) {
      toast.error("Please select a table.");
      return;
    }
    if (orderType === "takeaway" || orderType === "delivery") {
      if (!customerName.trim() || !customerPhone.trim()) {
        toast.error("Customer name and phone are required.");
        return;
      }
    }
    if (orderType === "delivery" && customerAddress.trim().length < 10) {
      toast.error("Please enter a valid delivery address (min 10 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ success: boolean; data: { orderNumber: number } }>(
        "/api/orders",
        {
          method: "POST",
          accessToken,
          headers: {
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            type: orderType,
            ...(orderType === "dine-in" ? { tableId: selectedTableId } : {}),
            ...(orderType !== "dine-in"
              ? {
                  customerName: customerName.trim(),
                  customerPhone: customerPhone.trim(),
                }
              : {}),
            ...(orderType === "delivery"
              ? { customerAddress: customerAddress.trim() }
              : {}),
            items: cartEntries.map((entry) => ({
              menuItemId: entry.menuItem.id,
              quantity: entry.quantity,
              ...(entry.notes.trim() ? { notes: entry.notes.trim() } : {}),
            })),
            ...(orderNotes.trim() ? { notes: orderNotes.trim() } : {}),
          }),
        },
      );
      toast.success(`Order #${res.data.orderNumber} placed!`);
      router.push("/orders");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <NewOrderSkeleton />;
  }

  return (
    <div className="p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            className="min-h-[44px] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-xl font-bold text-zinc-900">New Order</h1>
            <p className="text-xs text-zinc-500">
              {orderType === "dine-in" && selectedTable
                ? `Dine-In · Table ${selectedTable.tableNumber} (Cap ${selectedTable.capacity})`
                : orderType === "takeaway"
                ? "Takeaway · Counter Pickup"
                : orderType === "delivery"
                ? "Delivery · Customer Address"
                : "Select order details and add menu items"}
            </p>
          </div>
        </div>

        {/* Order Type Selector */}
        <div className="flex flex-wrap gap-2">
          {(["dine-in", "takeaway", "delivery"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setOrderType(t)}
              className={`min-h-[44px] cursor-pointer rounded-lg px-4 text-sm font-medium capitalize transition-colors ${
                orderType === t
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Order Target Info */}
      <div className="mb-6 rounded-xl border border-zinc-200 bg-white p-4">
        {orderType === "dine-in" ? (
          <div className="max-w-sm">
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              Select Table
            </label>
            <select
              value={selectedTableId}
              onChange={(e) => setSelectedTableId(e.target.value)}
              className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none"
            >
              <option value="">Select Table...</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tableNumber} (Cap {t.capacity} — {t.status})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Customer Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name"
                className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Customer Phone
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+919876543210"
                className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
              />
            </div>
            {orderType === "delivery" && (
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  Delivery Address
                </label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Full street address & landmark"
                  className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 3-Column POS Layout: Left Categories | Center Menu Items | Right Cart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Categories */}
        <aside className="lg:col-span-2">
          <p className="mb-2 hidden text-xs font-semibold uppercase tracking-wider text-zinc-400 lg:block">
            Categories
          </p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={`min-h-[44px] shrink-0 cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                selectedCategoryId === "all"
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`min-h-[44px] shrink-0 cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  selectedCategoryId === cat.id
                    ? "bg-zinc-900 text-white"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </aside>

        {/* Center: Menu Items */}
        <section className="lg:col-span-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes..."
                className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`min-h-[44px] cursor-pointer rounded-lg border px-4 text-sm font-medium transition-colors ${
                vegOnly
                  ? "border-green-600 bg-green-50 text-green-700"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              Veg Only
            </button>
          </div>

          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-white py-16 text-center">
              <UtensilsCrossed className="mb-2 h-8 w-8 text-zinc-300" />
              <p className="text-sm font-medium text-zinc-600">No menu items found</p>
              <p className="text-xs text-zinc-400">Try another category or search term</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredItems.map((item) => {
                const qty = cart[item.id]?.quantity ?? 0;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-colors ${
                      qty > 0 ? "border-zinc-900" : "border-zinc-200 hover:border-zinc-300"
                    }`}
                  >
                    <div className="mb-3 flex items-start gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-100 bg-zinc-50">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UtensilsCrossed className="h-5 w-5 text-zinc-300" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span
                            className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                              item.isVeg ? "bg-green-600" : "bg-red-600"
                            }`}
                            title={item.isVeg ? "Veg" : "Non-Veg"}
                          />
                          <span className="text-sm font-bold text-zinc-900">
                            {formatCurrency(item.price)}
                          </span>
                        </div>
                        <h3 className="truncate text-sm font-semibold text-zinc-900">
                          {item.name}
                        </h3>
                        {canReadStock && stockMap[item.id] !== undefined && (
                          <p
                            className={`mt-0.5 text-[11px] font-medium ${
                              stockMap[item.id] <= 0
                                ? "text-red-600"
                                : stockMap[item.id] <= 10
                                ? "text-amber-600"
                                : "text-zinc-500"
                            }`}
                          >
                            Stock: {stockMap[item.id]}
                          </p>
                        )}
                        {item.description && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {qty === 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => updateCartQty(item, 1)}
                        className="min-h-[44px] w-full cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        Add to Cart
                      </Button>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item, -1)}
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 hover:bg-zinc-100"
                          aria-label={`Decrease ${item.name}`}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="text-sm font-bold text-zinc-900">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item, 1)}
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
                          aria-label={`Increase ${item.name}`}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Cart */}
        <aside className="lg:col-span-4">
          <div className="sticky top-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-zinc-700" />
                <h2 className="text-sm font-semibold text-zinc-900">Order Cart</h2>
              </div>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                {totalItems} {totalItems === 1 ? "item" : "items"}
              </span>
            </div>

            {cartEntries.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-400">
                Select items from the menu to add them to the cart
              </div>
            ) : (
              <div className="mb-4 max-h-80 space-y-3 overflow-y-auto pr-1">
                {cartEntries.map((entry) => (
                  <div
                    key={entry.menuItem.id}
                    className="rounded-lg border border-zinc-100 bg-zinc-50 p-3"
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-zinc-900">
                          {entry.menuItem.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {formatCurrency(entry.menuItem.price)} × {entry.quantity} ={" "}
                          <span className="font-semibold text-zinc-800">
                            {formatCurrency(entry.menuItem.price * entry.quantity)}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(entry.menuItem.id)}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-white hover:text-red-600"
                        aria-label={`Remove ${entry.menuItem.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mb-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.menuItem, -1)}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100"
                        aria-label={`Remove one ${entry.menuItem.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-semibold">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(entry.menuItem, 1)}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100"
                        aria-label={`Add one ${entry.menuItem.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={entry.notes}
                      onChange={(e) => updateItemNotes(entry.menuItem.id, e.target.value)}
                      placeholder="Item note (optional, e.g. less spicy)"
                      className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-400 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="mb-4">
              <label className="mb-1 block text-xs font-medium text-zinc-600">
                Order Notes (Optional)
              </label>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="e.g. Serve starters first"
                className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
              />
            </div>

            <div className="mb-4 space-y-1.5 border-t border-zinc-100 pt-3">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {taxSettings.taxEnabled && (
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>GST ({taxSettings.taxRatePercent}%)</span>
                  <span>{formatCurrency(estimatedTax)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 text-base font-bold text-zinc-900">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handlePlaceOrder}
              disabled={submitting || cartEntries.length === 0}
              className="min-h-[44px] w-full cursor-pointer"
            >
              {submitting ? "Placing Order..." : "Place Order"}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<NewOrderSkeleton />}>
      <NewOrderContent />
    </Suspense>
  );
}
