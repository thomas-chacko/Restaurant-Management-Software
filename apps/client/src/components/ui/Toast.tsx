"use client";

import React, { useEffect } from "react";
import { CheckCircle, XCircle, AlertCircle, Info, X } from "lucide-react";
import { create } from "zustand";

// ── Types ────────────────────────────────────────────────────────────────────

type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastStore {
  toasts: Toast[];
  show: (type: ToastType, message: string, duration?: number) => void;
  remove: (id: string) => void;
}

// ── Store ────────────────────────────────────────────────────────────────────

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  show: (type, message, duration = 4000) => {
    const id = Math.random().toString(36).slice(2);
    set((state) => ({ toasts: [...state.toasts, { id, type, message, duration }] }));
    if (duration > 0) {
      setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, duration);
    }
  },
  remove: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

// ── Shorthand helpers ─────────────────────────────────────────────────────────

export const toast = {
  success: (message: string, duration?: number) => useToastStore.getState().show("success", message, duration),
  error:   (message: string, duration?: number) => useToastStore.getState().show("error", message, duration),
  warning: (message: string, duration?: number) => useToastStore.getState().show("warning", message, duration),
  info:    (message: string, duration?: number) => useToastStore.getState().show("info", message, duration),
};

// ── Config ────────────────────────────────────────────────────────────────────

const STYLES: Record<ToastType, { bg: string; border: string; icon: React.ElementType; iconColor: string }> = {
  success: { bg: "bg-white",   border: "border-green-200",  icon: CheckCircle,  iconColor: "text-green-500" },
  error:   { bg: "bg-white",   border: "border-red-200",    icon: XCircle,      iconColor: "text-red-500"   },
  warning: { bg: "bg-white",   border: "border-yellow-200", icon: AlertCircle,  iconColor: "text-yellow-500"},
  info:    { bg: "bg-white",   border: "border-blue-200",   icon: Info,         iconColor: "text-blue-500"  },
};

// ── Single Toast Item ─────────────────────────────────────────────────────────

function ToastItem({ toast: t }: { toast: Toast }) {
  const remove = useToastStore((s) => s.remove);
  const { bg, border, icon: Icon, iconColor } = STYLES[t.type];

  useEffect(() => {
    return () => {};
  }, []);

  return (
    <div
      className={`flex w-full max-w-sm items-start gap-3 rounded-xl border ${border} ${bg} px-4 py-3 shadow-lg transition-all duration-300`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
      <p className="flex-1 text-sm text-zinc-800">{t.message}</p>
      <button
        onClick={() => remove(t.id)}
        className="cursor-pointer text-zinc-400 transition-colors hover:text-zinc-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

// ── Toast Container ───────────────────────────────────────────────────────────

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
