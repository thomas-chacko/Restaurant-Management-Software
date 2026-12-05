"use client";

import { useEffect, useState } from "react";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";
import { apiFetch } from "@/lib/apiClient";
import { useAuthStore } from "@/store/authStore";

interface TaxSettings {
  taxEnabled: boolean;
  taxRatePercent: number;
  gstNumber: string | null;
  restaurantName: string | null;
  invoiceFooter: string | null;
}

export default function TaxBillingPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "admin";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    taxEnabled: true,
    taxRatePercent: "5",
    gstNumber: "",
    restaurantName: "",
    invoiceFooter: "",
  });

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    apiFetch<{ success: boolean; data: TaxSettings }>("/api/settings/tax", { accessToken })
      .then((res) => {
        if (!cancelled) {
          setForm({
            taxEnabled: res.data.taxEnabled,
            taxRatePercent: String(res.data.taxRatePercent),
            gstNumber: res.data.gstNumber ?? "",
            restaurantName: res.data.restaurantName ?? "",
            invoiceFooter: res.data.invoiceFooter ?? "",
          });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load tax settings.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(form.taxRatePercent);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      toast.error("Tax rate must be between 0 and 100.");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/settings/tax", {
        method: "PATCH",
        accessToken,
        body: JSON.stringify({
          taxEnabled: form.taxEnabled,
          taxRatePercent: rate,
          gstNumber: form.gstNumber.trim() || null,
          restaurantName: form.restaurantName.trim() || null,
          invoiceFooter: form.invoiceFooter.trim() || null,
        }),
      });
      toast.success("Tax & billing settings saved.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="mb-6 space-y-2">
          <div className="h-6 w-44 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-4 w-64 animate-pulse rounded-lg bg-zinc-100" />
        </div>
        <div className="max-w-2xl space-y-4 rounded-xl border border-zinc-200 bg-white p-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 text-white">
          <Receipt className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Tax & Billing Settings</h1>
          <p className="text-sm text-zinc-500">Configure GST rate and invoice details</p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div>
            <p className="text-sm font-medium text-zinc-900">Enable GST / Tax</p>
            <p className="text-xs text-zinc-500">
              Automatically calculate tax on new orders and discounts
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.taxEnabled}
            onChange={(e) => setForm((f) => ({ ...f, taxEnabled: e.target.checked }))}
            disabled={!isAdmin || saving}
            className="h-5 w-5 cursor-pointer accent-zinc-900"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              GST Rate (%)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="100"
              value={form.taxRatePercent}
              onChange={(e) => setForm((f) => ({ ...f, taxRatePercent: e.target.value }))}
              disabled={!isAdmin || saving}
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600">
              GSTIN / Tax Number
            </label>
            <input
              type="text"
              value={form.gstNumber}
              onChange={(e) => setForm((f) => ({ ...f, gstNumber: e.target.value }))}
              disabled={!isAdmin || saving}
              placeholder="e.g. 29ABCDE1234F1Z5"
              className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">
            Restaurant Name (on Invoice)
          </label>
          <input
            type="text"
            value={form.restaurantName}
            onChange={(e) => setForm((f) => ({ ...f, restaurantName: e.target.value }))}
            disabled={!isAdmin || saving}
            placeholder="Restaurant name"
            className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none disabled:opacity-50"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600">
            Invoice Footer Message
          </label>
          <input
            type="text"
            value={form.invoiceFooter}
            onChange={(e) => setForm((f) => ({ ...f, invoiceFooter: e.target.value }))}
            disabled={!isAdmin || saving}
            placeholder="Thank you for dining with us!"
            className="h-11 w-full rounded-lg border border-zinc-200 px-3 text-sm focus:border-zinc-400 focus:outline-none disabled:opacity-50"
          />
        </div>

        {isAdmin && (
          <Button type="submit" disabled={saving} className="min-h-[44px] cursor-pointer">
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        )}
      </form>
    </div>
  );
}
