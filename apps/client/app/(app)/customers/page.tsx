"use client";

import { useState, useEffect } from "react";
import { Search, UserCircle, Phone, MapPin, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

interface CustomerRow {
  phone: string;
  name: string | null;
  address: string | null;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function CustomersSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-32 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl border border-zinc-200 bg-white" />
        ))}
      </div>
    </div>
  );
}

export default function CustomersPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (debouncedSearch) params.set("search", debouncedSearch);

    apiFetch<{ success: boolean; data: CustomerRow[]; pagination: Pagination }>(
      `/api/customers?${params.toString()}`,
      { accessToken },
    )
      .then((res) => {
        if (!cancelled) {
          setCustomers(res.data);
          setPagination(res.pagination);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load customers.");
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
  }, [accessToken, page, debouncedSearch]);

  if (initialLoading) {
    return <CustomersSkeleton />;
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-zinc-900">Customers</h1>
        <p className="text-sm text-zinc-500">
          Directory of takeaway and delivery customers
        </p>
      </div>

      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by customer name or phone..."
          className="h-11 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm focus:border-zinc-400 focus:outline-none"
        />
      </div>

      <div className={`divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white ${refetching ? "opacity-60" : ""}`}>
        {customers.map((c) => (
          <div
            key={c.phone}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-100">
                <UserCircle className="h-5 w-5 text-zinc-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  {c.name ?? "Customer"}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-zinc-600">
                  <Phone className="h-3.5 w-3.5" />
                  {c.phone}
                </p>
                {c.address && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{c.address}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-sm font-bold text-zinc-900">
                {formatCurrency(c.totalSpent)}
              </p>
              <p className="text-xs text-zinc-500">
                {c.totalOrders} {c.totalOrders === 1 ? "order" : "orders"} · Last:{" "}
                {formatDate(c.lastOrderAt)}
              </p>
            </div>
          </div>
        ))}
        {customers.length === 0 && (
          <p className="py-12 text-center text-sm text-zinc-400">No customers found</p>
        )}
      </div>

      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
          <p className="text-xs text-zinc-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} customers)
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
    </div>
  );
}
