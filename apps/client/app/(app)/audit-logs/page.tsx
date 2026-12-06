"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Search, ChevronLeft, ChevronRight, Shield, ArrowRight } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { apiFetch } from "@/lib/apiClient";
import { formatDate } from "@/lib/utils";
import { Select } from "@/components/ui/Select";
import { Avatar } from "@/components/ui/Avatar";

// ── Types ────────────────────────────────────────────────────────────────────

interface AuditUser {
  id: string;
  name: string;
  email: string;
  role: string;
  profileImageUrl?: string | null;
}

interface AuditLog {
  id: string;
  action: string;
  resourceType: string | null;
  resourceId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  user: AuditUser;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface AuditLogsResponse {
  success: boolean;
  data: AuditLog[];
  pagination: Pagination;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const PAGE_LIMIT = 20;

const ACTION_COLORS: Record<string, string> = {
  staff_login:       "bg-blue-100 text-blue-700",
  staff_logout:      "bg-zinc-100 text-zinc-600",
  user_created:      "bg-green-100 text-green-700",
  user_deactivated:  "bg-red-100 text-red-700",
  user_activated:    "bg-green-100 text-green-700",
  password_reset:    "bg-orange-100 text-orange-700",
  password_changed:  "bg-orange-100 text-orange-700",
};

function ActionBadge({ action }: { action: string }) {
  const color = ACTION_COLORS[action] ?? "bg-zinc-100 text-zinc-600";
  const label = action.replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${color}`}>
      {label}
    </span>
  );
}

function formatLocalDate(iso: string) {
  return formatDate(iso);
}

const MONEY_METADATA_KEYS = new Set([
  'price',
  'total',
  'newTotal',
  'subtotal',
  'discount',
  'oldDiscount',
  'newDiscount',
  'amount',
  'tax',
  'unitPrice',
  'totalPrice',
  'salary',
]);

function formatMetadataValue(key: string, value: unknown): string {
  // Handle money fields - convert from paise to rupees
  if (MONEY_METADATA_KEYS.has(key) && typeof value === 'number') {
    return `₹${(value / 100).toFixed(2)}`;
  }
  
  // Handle booleans
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  
  // Handle objects - stringify them
  if (typeof value === 'object' && value !== null) {
    return JSON.stringify(value);
  }
  
  return String(value);
}

function MetadataValueText({
  field,
  value,
  className,
}: {
  field: string;
  value: unknown;
  className?: string;
}) {
  const formatted = formatMetadataValue(field, value);
  const isUrl = typeof value === "string" && /^https?:\/\//i.test(value);

  if (isUrl) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        title={value}
        className={`inline-block max-w-[200px] truncate align-bottom underline ${className ?? ""}`}
      >
        {formatted}
      </a>
    );
  }

  return <span className={`break-all ${className ?? ""}`}>{formatted}</span>;
}

function MetadataPreview({ metadata }: { metadata: Record<string, unknown> | null }) {
  if (!metadata || Object.keys(metadata).length === 0) return <span className="text-zinc-300">—</span>;
  
  const entries = Object.entries(metadata);
  
  return (
    <div className="min-w-0 space-y-1">
      {entries.map(([k, v]) => {
        // Check if this is a "changes" object with old/new values
        if (k === 'changes' && typeof v === 'object' && v !== null) {
          const changes = v as Record<string, { old: unknown; new: unknown }>;
          return (
            <div key={k} className="space-y-1">
              {Object.entries(changes).map(([field, change]) => (
                <div key={field} className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="shrink-0 font-medium text-zinc-600">{field}:</span>
                  <MetadataValueText field={field} value={change.old} className="text-red-600" />
                  <ArrowRight className="h-3 w-3 shrink-0 text-zinc-400" />
                  <MetadataValueText field={field} value={change.new} className="text-green-600" />
                </div>
              ))}
            </div>
          );
        }
        
        // Regular field
        return (
          <div key={k} className="text-xs text-zinc-500">
            <span className="font-medium text-zinc-600">{k}:</span>{' '}
            <MetadataValueText field={k} value={v} className="text-zinc-500" />
          </div>
        );
      })}
    </div>
  );
}

// ── Pagination Bar ────────────────────────────────────────────────────────────

function PaginationBar({ pagination, onPageChange }: { pagination: Pagination; onPageChange: (page: number) => void }) {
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
          .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
          .reduce<(number | "...")[]>((acc, p, i, arr) => {
            if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("...");
            acc.push(p);
            return acc;
          }, [])
          .map((p, i) =>
            p === "..." ? (
              <span key={`ellipsis-${i}`} className="px-1 text-xs text-zinc-400">…</span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p as number)}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                  p === page ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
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

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AuditLogsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [page, setPage] = useState(1);

  const isMounted = useRef(false);
  const fetchingRef = useRef(false);

  const fetchLogs = useCallback(async (currentPage = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(currentPage));
      params.set("limit", String(PAGE_LIMIT));
      if (actionFilter) params.set("action", actionFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await apiFetch<AuditLogsResponse>(`/api/audit-logs?${params.toString()}`, { accessToken });
      setLogs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, actionFilter, search]);

  // Initial fetch and page changes
  useEffect(() => {
    if (!accessToken) return;
    if (fetchingRef.current) return; // Skip if already fetching
    
    fetchingRef.current = true;
    fetchLogs(page).finally(() => {
      fetchingRef.current = false;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, page]);

  // Filter changes — reset page and fetch, but skip on initial mount
  useEffect(() => {
    if (!accessToken) return;
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    setPage(1);
    fetchLogs(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionFilter]);

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (accessToken) { setPage(1); fetchLogs(1); }
    }, 400);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <div className="p-4 md:p-6">

      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-zinc-900">Audit Logs</h1>
        <p className="text-sm text-zinc-500">{pagination.total} total events</p>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by action..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 py-2 pl-9 pr-3 text-sm transition-colors focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <Select
          value={actionFilter}
          onChange={setActionFilter}
          options={[
            { value: "", label: "All Actions" },
            { value: "staff_login", label: "Login" },
            { value: "staff_logout", label: "Logout" },
            { value: "user_created", label: "User Created" },
            { value: "user_deactivated", label: "User Deactivated" },
            { value: "user_activated", label: "User Activated" },
            { value: "password_reset", label: "Password Reset" },
            { value: "password_changed", label: "Password Changed" },
          ]}
          className="sm:w-52"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        {loading ? (
          <div className="divide-y divide-zinc-100">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <div className="h-8 w-8 animate-pulse rounded-full bg-zinc-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-48 animate-pulse rounded bg-zinc-100" />
                </div>
                <div className="h-6 w-24 animate-pulse rounded-full bg-zinc-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-red-600">{error}</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center">
            <Shield className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
            <p className="text-sm text-zinc-400">No audit logs found</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  <th className="px-5 py-3">Staff Member</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Resource</th>
                  <th className="px-5 py-3">Details</th>
                  <th className="px-5 py-3">IP</th>
                  <th className="px-5 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={log.user.name} imageUrl={log.user.profileImageUrl} className="h-8 w-8" />
                        <div>
                          <p className="font-medium text-zinc-900">{log.user.name}</p>
                          <p className="text-xs capitalize text-zinc-400">{log.user.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <ActionBadge action={log.action} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-zinc-500 capitalize">
                      {log.resourceType ?? "—"}
                    </td>
                    <td className="max-w-sm overflow-hidden px-5 py-3.5">
                      <MetadataPreview metadata={log.metadata} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-400">
                      {log.ipAddress ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-zinc-400 whitespace-nowrap">
                      {formatLocalDate(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile cards */}
            <div className="divide-y divide-zinc-100 md:hidden">
              {logs.map((log) => (
                <div key={log.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Avatar name={log.user.name} imageUrl={log.user.profileImageUrl} className="h-8 w-8" />
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-zinc-900">{log.user.name}</p>
                        <ActionBadge action={log.action} />
                        <p className="text-xs text-zinc-400">{formatLocalDate(log.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                  {log.metadata && Object.keys(log.metadata).length > 0 && (
                    <div className="mt-2 pl-11">
                      <MetadataPreview metadata={log.metadata} />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <PaginationBar pagination={pagination} onPageChange={(p) => { setPage(p); }} />
          </>
        )}
      </div>
    </div>
  );
}
