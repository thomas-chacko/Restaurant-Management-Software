"use client";

import { useEffect, useState, useCallback } from "react";
import { BarChart3 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { formatCurrency } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

interface SalesReport {
  summary: {
    totalRevenue: number;
    totalSubtotal: number;
    totalDiscount: number;
    totalTax: number;
    orderCount: number;
  };
  byType: { type: string; orderCount: number; revenue: number }[];
  byPaymentMethod: { paymentMethod: string | null; orderCount: number; revenue: number }[];
}

interface TopItem {
  menuItemId: string;
  menuItemName: string;
  quantitySold: number;
  revenue: number;
}

function ReportsSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <div className="h-6 w-32 animate-pulse rounded-lg bg-zinc-100" />
        <div className="h-4 w-56 animate-pulse rounded-lg bg-zinc-100" />
      </div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-white" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-zinc-200 bg-white" />
    </div>
  );
}

export default function ReportsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sales, setSales] = useState<SalesReport | null>(null);
  const [topItems, setTopItems] = useState<TopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (fromDate) params.set("from", new Date(`${fromDate}T00:00:00`).toISOString());
    if (toDate) params.set("to", new Date(`${toDate}T23:59:59`).toISOString());
    const qs = params.toString();
    return qs ? `?${qs}` : "";
  }, [fromDate, toDate]);

  const fetchReports = useCallback(async () => {
    if (!accessToken) return;
    const qs = buildQuery();
    const [salesRes, itemsRes] = await Promise.all([
      apiFetch<{ success: boolean; data: SalesReport }>(`/api/reports/sales${qs}`, {
        accessToken,
      }),
      apiFetch<{ success: boolean; data: TopItem[] }>(`/api/reports/items${qs}`, {
        accessToken,
      }),
    ]);
    setSales(salesRes.data);
    setTopItems(itemsRes.data);
  }, [accessToken, buildQuery]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const qs = buildQuery();
    Promise.all([
      apiFetch<{ success: boolean; data: SalesReport }>(`/api/reports/sales${qs}`, {
        accessToken,
      }),
      apiFetch<{ success: boolean; data: TopItem[] }>(`/api/reports/items${qs}`, {
        accessToken,
      }),
    ])
      .then(([salesRes, itemsRes]) => {
        if (!cancelled) {
          setSales(salesRes.data);
          setTopItems(itemsRes.data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load reports.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, buildQuery]);

  const handleApplyFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    setFiltering(true);
    try {
      await fetchReports();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to filter reports.");
    } finally {
      setFiltering(false);
    }
  };

  if (loading) {
    return <ReportsSkeleton />;
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 text-white">
          <BarChart3 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Sales & Item Reports</h1>
          <p className="text-sm text-zinc-500">Revenue breakdown and top-selling items</p>
        </div>
      </div>

      <form
        onSubmit={handleApplyFilter}
        className="mb-6 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-11 rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-11 rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <Button type="submit" disabled={filtering} className="min-h-[44px] cursor-pointer">
          {filtering ? "Loading..." : "Apply Filter"}
        </Button>
      </form>

      {sales && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-4">
                <p className="text-xs text-zinc-500">Total Revenue</p>
                <p className="mt-1 text-2xl font-bold text-zinc-900">
                  {formatCurrency(sales.summary.totalRevenue)}
                </p>
              </CardContent>
            </Card>
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-4">
                <p className="text-xs text-zinc-500">Completed Orders</p>
                <p className="mt-1 text-2xl font-bold text-zinc-900">
                  {sales.summary.orderCount}
                </p>
              </CardContent>
            </Card>
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-4">
                <p className="text-xs text-zinc-500">Total Tax (GST)</p>
                <p className="mt-1 text-2xl font-bold text-zinc-900">
                  {formatCurrency(sales.summary.totalTax)}
                </p>
              </CardContent>
            </Card>
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-4">
                <p className="text-xs text-zinc-500">Discounts Given</p>
                <p className="mt-1 text-2xl font-bold text-zinc-900">
                  {formatCurrency(sales.summary.totalDiscount)}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <h2 className="mb-3 text-sm font-semibold text-zinc-900">By Order Type</h2>
                <div className="space-y-2">
                  {sales.byType.map((row) => (
                    <div key={row.type} className="flex items-center justify-between text-sm">
                      <span className="capitalize text-zinc-700">
                        {row.type} ({row.orderCount})
                      </span>
                      <span className="font-semibold text-zinc-900">
                        {formatCurrency(row.revenue)}
                      </span>
                    </div>
                  ))}
                  {sales.byType.length === 0 && (
                    <p className="text-xs text-zinc-400">No completed orders in range</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border-zinc-200 bg-white">
              <CardContent className="p-5">
                <h2 className="mb-3 text-sm font-semibold text-zinc-900">By Payment Method</h2>
                <div className="space-y-2">
                  {sales.byPaymentMethod.map((row, idx) => (
                    <div key={idx} className="flex items-center justify-between text-sm">
                      <span className="uppercase text-zinc-700">
                        {row.paymentMethod ?? "Unknown"} ({row.orderCount})
                      </span>
                      <span className="font-semibold text-zinc-900">
                        {formatCurrency(row.revenue)}
                      </span>
                    </div>
                  ))}
                  {sales.byPaymentMethod.length === 0 && (
                    <p className="text-xs text-zinc-400">No completed payments in range</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Card className="border-zinc-200 bg-white">
        <CardContent className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900">Top Selling Items</h2>
          <div className="divide-y divide-zinc-100">
            {topItems.map((item) => (
              <div key={item.menuItemId} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-zinc-900">{item.menuItemName}</p>
                  <p className="text-xs text-zinc-500">{item.quantitySold} sold</p>
                </div>
                <span className="font-bold text-zinc-900">{formatCurrency(item.revenue)}</span>
              </div>
            ))}
            {topItems.length === 0 && (
              <p className="py-6 text-center text-xs text-zinc-400">No item sales yet</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
