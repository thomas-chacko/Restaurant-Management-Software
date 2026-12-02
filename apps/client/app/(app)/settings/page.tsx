"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";

interface MeResponse {
  success: boolean;
  data: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export default function SettingsPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const logout = useAuthStore((s) => s.logout);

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
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);

    if (!oldPassword || !newPassword || !confirmPassword) {
      setPwError("All fields are required.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Passwords do not match");
      return;
    }
    if (newPassword === oldPassword) {
      setPwError("New password must differ from current password");
      return;
    }

    setPwLoading(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        accessToken,
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      setPwSuccess(true);
      setTimeout(async () => {
        await logout();
        router.push("/login");
      }, 1500);
    } catch (err: unknown) {
      setPwError(err instanceof Error ? err.message : "Failed to change password.");
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 p-4 md:p-6">
      {/* Profile section */}
      {profileLoading ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="mb-4 h-5 w-24 animate-pulse rounded bg-zinc-200" />
          <div className="space-y-4">
            <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-zinc-100" />
            <div className="h-4 w-1/4 animate-pulse rounded bg-zinc-100" />
          </div>
        </div>
      ) : profileError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <p className="text-sm text-red-700">{profileError}</p>
        </div>
      ) : profile ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-zinc-900">Profile</h2>
          <div className="space-y-4">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">Name</p>
              <p className="text-sm text-zinc-900">{profile.name}</p>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">Email</p>
              <p className="text-sm text-zinc-900">{profile.email}</p>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">Role</p>
              <p className="text-sm capitalize text-zinc-900">{profile.role}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-zinc-400">Contact an administrator to update your profile.</p>
        </div>
      ) : null}

      {/* Change Password section */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-zinc-900">Change Password</h2>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-500">
              Current Password
            </span>
            <input
              type="password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              disabled={pwLoading || pwSuccess}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-500">
              New Password
            </span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={pwLoading || pwSuccess}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-500">
              Confirm New Password
            </span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={pwLoading || pwSuccess}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 transition-colors focus:border-zinc-400 focus:outline-none disabled:opacity-50"
            />
          </label>

          {pwError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
              <p className="text-sm text-red-700">{pwError}</p>
            </div>
          )}

          {pwSuccess && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2">
              <p className="text-sm text-green-700">Password changed. You will be logged out.</p>
            </div>
          )}

          <Button
            type="submit"
            variant="default"
            className="w-full"
            disabled={pwLoading || pwSuccess}
          >
            {pwLoading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Please wait...
              </span>
            ) : (
              "Change Password"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
