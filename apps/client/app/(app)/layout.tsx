"use client";

import { useState, useEffect } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { AIChat } from "@/components/ai/AIChat";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store";

const pageTitles: Record<string, { title: string; description?: string }> = {
  "/dashboard": {
    title: "Dashboard",
    description: "Welcome back, here's what's happening today",
  },
  "/profile": {
    title: "Profile",
    description: "View and manage your profile information",
  },
  "/orders": {
    title: "Orders",
    description: "Manage and track all orders",
  },
  "/billing": {
    title: "Billing",
    description: "Process payments and close bills",
  },
  "/delivery": {
    title: "Delivery",
    description: "Manage deliveries and riders",
  },
  "/tables": {
    title: "Tables",
    description: "Manage restaurant tables",
  },
  "/menu": {
    title: "Menu",
    description: "Manage menu items and categories",
  },
  "/inventory": {
    title: "Inventory",
    description: "Track stock and inventory",
  },
  "/customers": {
    title: "Customers",
    description: "Manage customer database",
  },
  "/staff": {
    title: "Staff",
    description: "Manage staff and roles",
  },
  "/reports": {
    title: "Reports",
    description: "View sales and performance reports",
  },
  "/settings": {
    title: "Settings",
    description: "Configure system settings",
  },
  "/kitchen": {
    title: "Kitchen Queue",
    description: "Manage kitchen orders",
  },
  "/users": {
    title: "Users",
    description: "Manage staff accounts and roles",
  },
  "/audit-logs": {
    title: "Audit Logs",
    description: "View system activity logs",
  },
  "/categories": {
    title: "Categories",
    description: "Manage menu categories",
  },
  "/tax-billing": {
    title: "Tax & Billing",
    description: "Configure tax and billing settings",
  },
};

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const pageInfo = pageTitles[pathname] || { title: "Restaurant Management" };

  useEffect(() => {
    setMounted(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    if (mounted && !isLoading && user === null) {
      router.push("/login");
    }
  }, [mounted, isLoading, user, router]);

  // Before client mount or while restoring session — show spinner
  if (!mounted || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="h-10 w-10 animate-spin rounded-full border-4 border-zinc-200 border-t-zinc-900" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // TODO: add waiter to Sidebar role type
  const sidebarRole =
    user.role === "waiter"
      ? "manager"
      : (user.role as "admin" | "manager" | "kitchen" | "delivery");

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50">
      <Sidebar
        role={sidebarRole}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header
          title={pageInfo.title}
          description={pageInfo.description}
          onMenuClick={() => setSidebarOpen(true)}
          notificationCount={3}
        />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
      <AIChat />
    </div>
  );
}
