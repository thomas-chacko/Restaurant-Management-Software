"use client";

import { Bell, LogOut, Menu, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { ConfirmModal } from "@/components/ui/Modal";

interface HeaderProps {
  title: string;
  description?: string;
  onMenuClick: () => void;
  notificationCount?: number;
}

function getInitials(name: string | undefined | null): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export function Header({ title, description, onMenuClick, notificationCount = 0 }: HeaderProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const avatarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [dropdownOpen]);

  const handleLogout = async () => {
    setLogoutLoading(true);
    try {
      await logout();
      router.push("/login");
    } finally {
      setLogoutLoading(false);
    }
  };

  const initials = getInitials(user?.name);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="flex h-16 items-center justify-between px-4 md:px-6">
          {/* Left: Menu button + Title */}
          <div className="flex items-center gap-3 md:gap-4">
            <button
              onClick={onMenuClick}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg bg-zinc-900 text-white transition-colors hover:bg-zinc-800 lg:hidden"
              aria-label="Toggle menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div>
              <h1 className="text-lg md:text-xl font-bold text-zinc-900">{title}</h1>
              {description && (
                <p className="hidden sm:block text-xs md:text-sm text-zinc-500">{description}</p>
              )}
            </div>
          </div>

          {/* Right: Notifications + User */}
          <div className="flex items-center gap-2 md:gap-4">
            {/* Notification Bell */}
            <button className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100">
              <Bell className="h-5 w-5" />
              {notificationCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-semibold text-white">
                  {notificationCount > 9 ? "9+" : notificationCount}
                </span>
              )}
            </button>

            {/* User Avatar with dropdown */}
            <div ref={avatarRef} className="relative">
              <div
                onClick={() => setDropdownOpen((prev) => !prev)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white select-none"
              >
                {initials}
              </div>

              {dropdownOpen && (
                <div className="absolute right-0 top-12 z-50 min-w-48 rounded-xl border border-zinc-200 bg-white shadow-lg">
                  {/* User info header */}
                  <div className="border-b border-zinc-100 px-4 py-3">
                    <p className="text-sm font-semibold text-zinc-900">{user?.name ?? "—"}</p>
                    <p className="text-xs capitalize text-zinc-500">{user?.role ?? "—"}</p>
                  </div>

                  {/* Settings link */}
                  <Link
                    href="/settings"
                    onClick={() => setDropdownOpen(false)}
                    className="flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm text-zinc-700 transition-colors hover:bg-zinc-50"
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </Link>

                  {/* Logout button */}
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      setLogoutModalOpen(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <ConfirmModal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleLogout}
        title="Log out"
        description="Are you sure you want to log out?"
        confirmLabel="Log out"
        variant="danger"
        loading={logoutLoading}
      />
    </>
  );
}
