"use client";

import React from "react";

// ── Skeleton primitives ───────────────────────────────────────

function SkeletonBox({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-stone-100 ${className ?? ""}`} />;
}

// ── Table skeleton — matches list pages (users, menu, audit-logs, categories) ──

export function TablePageSkeleton({ rows = 8, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="p-4 md:p-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-32" />
          <SkeletonBox className="h-4 w-24" />
        </div>
        <SkeletonBox className="h-10 w-28 rounded-2xl" />
      </div>

      {/* Filters */}
      <div className="mb-4 flex gap-3">
        <SkeletonBox className="h-10 flex-1 rounded-xl" />
        <SkeletonBox className="h-10 w-36 rounded-xl" />
        <SkeletonBox className="h-10 w-36 rounded-xl" />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-3xl border-2 border-stone-100 bg-white">
        {/* Header row */}
        <div className="flex gap-4 border-b-2 border-stone-100 bg-stone-50 px-5 py-3">
          {Array.from({ length: cols }).map((_, i) => (
            <SkeletonBox key={i} className="h-3 flex-1" />
          ))}
        </div>
        {/* Data rows */}
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-stone-50 px-5 py-4 last:border-0">
            <SkeletonBox className="h-9 w-9 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <SkeletonBox className={`h-3.5 ${i % 2 === 0 ? "w-40" : "w-32"}`} />
              <SkeletonBox className={`h-3 ${i % 2 === 0 ? "w-56" : "w-44"}`} />
            </div>
            {Array.from({ length: cols - 2 }).map((_, j) => (
              <SkeletonBox key={j} className="h-6 w-20 rounded-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Settings skeleton ─────────────────────────────────────────

export function SettingsPageSkeleton() {
  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 space-y-2">
        <SkeletonBox className="h-6 w-28" />
        <SkeletonBox className="h-4 w-48" />
      </div>
      <div className="space-y-6">
        <div>
          <SkeletonBox className="mb-3 h-3 w-20" />
          <div className="overflow-hidden rounded-3xl border-2 border-stone-100 bg-white">
            <div className="border-b-2 border-stone-100 p-5">
              <div className="flex items-center gap-3 mb-4">
                <SkeletonBox className="h-9 w-9 rounded-xl" />
                <div className="space-y-1.5">
                  <SkeletonBox className="h-3.5 w-24" />
                  <SkeletonBox className="h-3 w-40" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 pl-12">
                {[1,2,3].map(i => (
                  <div key={i} className="space-y-1.5">
                    <SkeletonBox className="h-3 w-16" />
                    <SkeletonBox className="h-4 w-28" />
                  </div>
                ))}
              </div>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <SkeletonBox className="h-9 w-9 rounded-xl" />
                <div className="space-y-1.5">
                  <SkeletonBox className="h-3.5 w-32" />
                  <SkeletonBox className="h-3 w-44" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 pl-12">
                {[1,2,3].map(i => <SkeletonBox key={i} className="h-10 rounded-xl" />)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Dashboard skeleton ────────────────────────────────────────

export function DashboardPageSkeleton() {
  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-6 grid gap-4 md:gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1,2,3,4].map(i => (
          <div key={i} className="rounded-3xl border-2 border-stone-100 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <SkeletonBox className="h-3.5 w-24" />
              <SkeletonBox className="h-9 w-9 rounded-xl" />
            </div>
            <SkeletonBox className="h-8 w-20 mb-2" />
            <SkeletonBox className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="rounded-3xl border-2 border-stone-100 bg-white p-6">
        <SkeletonBox className="h-5 w-32 mb-4" />
        <div className="space-y-3">
          {[1,2,3,4].map(i => (
            <div key={i} className="flex items-center justify-between rounded-2xl border-2 border-stone-100 p-4">
              <div className="flex items-center gap-4">
                <SkeletonBox className="h-11 w-11 rounded-2xl" />
                <div className="space-y-2">
                  <SkeletonBox className="h-3.5 w-32" />
                  <SkeletonBox className="h-3 w-24" />
                </div>
              </div>
              <div className="space-y-2 text-right">
                <SkeletonBox className="h-4 w-20 ml-auto" />
                <SkeletonBox className="h-3 w-14 ml-auto" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
