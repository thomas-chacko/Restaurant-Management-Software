"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User, Lock, Download, CheckCircle2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { usePwaStore } from "@/store/pwaStore";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/Toast";

interface MeResponse {
  success: boolean;
  data: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

function SectionHeader({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100">
        <Icon className="h-4 w-4 text-zinc-600" />
      </div>
      <div>
        <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
        <p className="text-xs text-zinc-500">{description}</p>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const logout = useAuthStore((s) => s.logout);
  const deferredPrompt = usePwaStore((s) => s.deferredPrompt);
  const isInstalled = usePwaStore((s) => s.isInstalled);
  const promptInstall = usePwaStore((s) => s.promptInstall);
  const [installingApp, setInstallingApp] = useState(false);

  const handleInstallApp = async () => {
    setInstallingApp(true);
    try {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("App installed successfully.");
      }
    } finally {
      setInstallingApp(false);
    }
  };

  // --- Profile state ---
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profile, setProfile] = useState<MeResponse["data"] | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    apiFetch<MeResponse>("/api/auth/me", { accessToken })
      .then((res) => {
        if (!cancelled) {
          setProfile(res.data);
          setProfileError(null);
          setProfileLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setProfileError(err instanceof Error ? err.message : "Failed to load profile.");
          setProfileLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [accessToken]);

  // --- Change password state ---
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!oldPassword || !newPassword || !confirmPassword) {
      setPwError("All fields are required.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }
    if (newPassword === oldPassword) {
      setPwError("New password must differ from current password.");
      return;
    }
    setPwLoading(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        accessToken,
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      toast.success("Password changed successfully. Please log in again.");
      setTimeout(async () => {
        await logout();
        router.push("/login");
      }, 1500);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to change password.");
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6">

      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-zinc-900">Settings</h1>
        <p className="text-sm text-zinc-500">Manage your account and preferences</p>
      </div>

      <div className="space-y-6">

        {/* ── Account section ─────────────────────────────── */}
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Account</p>
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">

            {/* Profile row */}
            <div className="border-b border-zinc-100 p-5">
              <SectionHeader icon={User} title="Profile" description="Your account information" />
              <div className="mt-4 pl-12">
                {profileLoading ? (
                  <div className="space-y-3">
                    <div className="h-4 w-48 animate-pulse rounded bg-zinc-100" />
                    <div className="h-4 w-64 animate-pulse rounded bg-zinc-100" />
                    <div className="h-4 w-24 animate-pulse rounded bg-zinc-100" />
                  </div>
                ) : profileError ? (
                  <p className="text-sm text-red-600">{profileError}</p>
                ) : profile ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <p className="mb-0.5 text-xs text-zinc-400">Name</p>
                      <p className="text-sm font-medium text-zinc-900">{profile.name}</p>
                    </div>
                    <div>
                      <p className="mb-0.5 text-xs text-zinc-400">Email</p>
                      <p className="text-sm font-medium text-zinc-900">{profile.email}</p>
                    </div>
                    <div>
                      <p className="mb-0.5 text-xs text-zinc-400">Role</p>
                      <p className="text-sm font-medium capitalize text-zinc-900">{profile.role}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Change Password row */}
            <div className="p-5">
              <SectionHeader icon={Lock} title="Change Password" description="Update your login password" />
              <div className="mt-4 pl-12">
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Current Password</label>
                      <input
                        type="password"
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        disabled={pwLoading}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">New Password</label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        disabled={pwLoading}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-500">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={pwLoading}
                        placeholder="••••••••"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {pwError && (
                    <p className="text-xs text-red-600">{pwError}</p>
                  )}

                  <Button
                    type="submit"
                    size="sm"
                    disabled={pwLoading}
                  >
                    {pwLoading ? (
                      <span className="flex items-center gap-2">
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Updating...
                      </span>
                    ) : "Update Password"}
                  </Button>
                </form>
              </div>
            </div>

          </div>
        </div>

        {/* ── App section ─────────────────────────────────── */}
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">App</p>
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="p-5">
              <SectionHeader
                icon={Download}
                title="Install App"
                description="Install this app on your device for quick access and offline support"
              />
              <div className="mt-4 pl-12">
                {isInstalled ? (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    App is installed on this device
                  </div>
                ) : deferredPrompt ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleInstallApp}
                    disabled={installingApp}
                    className="min-h-[44px] cursor-pointer px-4"
                  >
                    <Download className="h-4 w-4" />
                    {installingApp ? "Installing..." : "Install App"}
                  </Button>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Install prompt is not available in this browser right now. You can also install from your browser&apos;s address bar or menu.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Future sections go here, e.g.:
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Restaurant</p>
            ...
          </div>
        */}

      </div>
    </div>
  );
}
