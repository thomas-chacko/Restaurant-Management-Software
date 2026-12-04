"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Plus, Search, MoreVertical, ShieldCheck, UserX, UserCheck, KeyRound, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Modal, ConfirmModal } from "@/components/ui/Modal";
import { formatDateOnly } from "@/lib/utils";
import { toast } from "@/components/ui/Toast";
import { Select } from "@/components/ui/Select";
import { Avatar } from "@/components/ui/Avatar";
import { ProfileSections } from "@/components/profile/ProfileSections";
import { ProfileImageField } from "@/components/profile/ProfileImageField";
import {
  PROFILE_FIELDS,
  buildProfilePayload,
  toFormValues,
  type ProfileFieldKey,
  type ProfileFormValues,
  type UserProfile,
} from "@/components/profile/profileFields";

// ── Types ────────────────────────────────────────────────────────────────────

type Role = "admin" | "manager" | "waiter" | "kitchen" | "delivery";

interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string;
  isActive: boolean;
  createdAt: string;
  profileImageUrl?: string | null;
}

interface ProfileResponse {
  success: boolean;
  data: UserProfile;
}

interface EditDraft {
  values: ProfileFormValues;
  original: ProfileFormValues;
  role: Role;
  originalRole: Role;
  imageUrl: string | null;
  originalImageUrl: string | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface UsersResponse {
  success: boolean;
  data: User[];
  pagination: Pagination;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const ROLE_COLORS: Record<Role, string> = {
  admin:    "bg-purple-100 text-purple-700",
  manager:  "bg-blue-100 text-blue-700",
  waiter:   "bg-yellow-100 text-yellow-700",
  kitchen:  "bg-orange-100 text-orange-700",
  delivery: "bg-green-100 text-green-700",
};

const ROLES: Role[] = ["admin", "manager", "waiter", "kitchen", "delivery"];
const PAGE_LIMIT = 15;

function RoleBadge({ role }: { role: Role }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_COLORS[role]}`}>
      {role}
    </span>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${isActive ? "bg-green-100 text-green-700" : "bg-zinc-100 text-zinc-500"}`}>
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

// Fields an admin can change in the edit modal (email is read-only)
const ADMIN_EDITABLE_FIELDS = PROFILE_FIELDS.filter((field) => !field.readOnly);

// ── Pagination Component ──────────────────────────────────────────────────────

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

export default function UsersPage() {
  const accessToken = useAuthStore((s) => s.accessToken);

  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);

  const isMounted = useRef(false);
  const fetchingRef = useRef(false);

  // Dropdown menu
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Create user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({ name: "", email: "", phone: "", role: "waiter" as Role, password: "" });

  // Edit user modal
  const currentUserId = useAuthStore((s) => s.user?.id);
  const updateCurrentUser = useAuthStore((s) => s.updateUser);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Reset password modal
  const [resetUser, setResetUser] = useState<User | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  // Deactivate/activate confirm
  const [toggleUser, setToggleUser] = useState<User | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchUsers = useCallback(async (currentPage = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(currentPage));
      params.set("limit", String(PAGE_LIMIT));
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (statusFilter !== "all") params.set("isActive", statusFilter === "active" ? "true" : "false");
      if (search.trim()) params.set("search", search.trim());

      const res = await apiFetch<UsersResponse>(`/api/users?${params.toString()}`, { accessToken });
      setUsers(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, roleFilter, statusFilter, search]);

  // Initial fetch and page changes
  useEffect(() => {
    if (!accessToken) return;
    if (fetchingRef.current) return; // Skip if already fetching
    
    fetchingRef.current = true;
    fetchUsers(page).finally(() => {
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
    fetchUsers(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, statusFilter]);

  // Search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (accessToken) {
        setPage(1);
        fetchUsers(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    setOpenMenuId(null);
  };

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);
    try {
      await apiFetch<UsersResponse>("/api/users", {
        method: "POST",
        accessToken,
        body: JSON.stringify(createForm),
      });
      setCreateOpen(false);
      setCreateForm({ name: "", email: "", phone: "", role: "waiter", password: "" });
      toast.success("Staff member created successfully.");
      await fetchUsers(page);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create user.");
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (user: User) => {
    setEditUser(user);
    setEditDraft(null);
    setEditError(null);
    setOpenMenuId(null);
  };

  const closeEdit = () => {
    setEditUser(null);
    setEditDraft(null);
    setEditError(null);
  };

  // Load the full profile (including sensitive fields, admin only) when the edit modal opens
  useEffect(() => {
    if (!editUser || !accessToken) return;
    let cancelled = false;

    apiFetch<ProfileResponse>(`/api/users/${editUser.id}`, { accessToken })
      .then((res) => {
        if (cancelled) return;
        setEditDraft({
          values: toFormValues(res.data),
          original: toFormValues(res.data),
          role: res.data.role as Role,
          originalRole: res.data.role as Role,
          imageUrl: res.data.profileImageUrl ?? null,
          originalImageUrl: res.data.profileImageUrl ?? null,
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) setEditError(err instanceof Error ? err.message : "Failed to load user.");
      });

    return () => {
      cancelled = true;
    };
  }, [editUser, accessToken]);

  const updateEditValue = (key: ProfileFieldKey, value: string) => {
    setEditDraft((d) => (d ? { ...d, values: { ...d.values, [key]: value } } : d));
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser || !editDraft) return;

    const payload = buildProfilePayload(editDraft.original, editDraft.values, ADMIN_EDITABLE_FIELDS);
    if (editDraft.role !== editDraft.originalRole) payload.role = editDraft.role;
    if (editDraft.imageUrl !== editDraft.originalImageUrl) payload.profileImageUrl = editDraft.imageUrl;
    if (Object.keys(payload).length === 0) {
      closeEdit();
      return;
    }

    setEditError(null);
    setEditLoading(true);
    try {
      const res = await apiFetch<ProfileResponse>(`/api/users/${editUser.id}`, {
        method: "PATCH",
        accessToken,
        body: JSON.stringify(payload),
      });
      if (editUser.id === currentUserId) {
        updateCurrentUser({ name: res.data.name, profileImageUrl: res.data.profileImageUrl ?? null });
      }
      closeEdit();
      toast.success("Staff member updated successfully.");
      await fetchUsers(page);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to update user.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleToggle = async () => {
    if (!toggleUser) return;
    setToggleLoading(true);
    try {
      const action = toggleUser.isActive ? "deactivate" : "activate";
      await apiFetch(`/api/users/${toggleUser.id}/${action}`, { method: "PATCH", accessToken });
      toast.success(`${toggleUser.name} has been ${toggleUser.isActive ? "deactivated" : "activated"}.`);
      setToggleUser(null);
      await fetchUsers(page);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
      setToggleUser(null);
    } finally {
      setToggleLoading(false);
    }
  };

  const openReset = (user: User) => {
    setResetUser(user);
    setNewPassword("");
    setResetError(null);
    setOpenMenuId(null);
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    setResetError(null);
    if (!newPassword || newPassword.length < 8) {
      setResetError("Password must be at least 8 characters.");
      return;
    }
    if (!/[A-Z]/.test(newPassword)) {
      setResetError("Password must contain at least one uppercase letter.");
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      setResetError("Password must contain at least one number.");
      return;
    }
    setResetLoading(true);
    try {
      await apiFetch(`/api/users/${resetUser.id}/reset-password`, {
        method: "POST",
        accessToken,
        body: JSON.stringify({ newPassword }),
      });
      setResetUser(null);
      setNewPassword("");
      toast.success(`Password reset successfully for ${resetUser.name}.`);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setResetLoading(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-4 md:p-6">

      {/* Page header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Users</h1>
          <p className="text-sm text-zinc-500">{pagination.total} staff members</p>
        </div>
        <Button onClick={() => { setCreateError(null); setCreateOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Staff
        </Button>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 py-2 pl-9 pr-3 text-sm transition-colors focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <Select
          value={roleFilter}
          onChange={(v) => setRoleFilter(v as Role | "all")}
          options={[
            { value: "all", label: "All Roles" },
            ...ROLES.map(r => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) })),
          ]}
          className="sm:w-40"
        />
        <Select
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as "all" | "active" | "inactive")}
          options={[
            { value: "all", label: "All Status" },
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ]}
          className="sm:w-36"
        />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
        {loading ? (
          <div className="divide-y divide-zinc-100">
            {[...Array(PAGE_LIMIT)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <div className="h-9 w-9 animate-pulse rounded-full bg-zinc-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 animate-pulse rounded bg-zinc-100" />
                  <div className="h-3 w-48 animate-pulse rounded bg-zinc-100" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 text-center text-sm text-red-600">{error}</div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center">
            <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
            <p className="text-sm text-zinc-400">No users found</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="overflow-x-auto">
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  <th className="px-5 py-3">Staff Member</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((user, index) => (
                  <tr key={user.id} className="hover:bg-zinc-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name} imageUrl={user.profileImageUrl} className="h-9 w-9" />
                        <div>
                          <p className="font-medium text-zinc-900">{user.name}</p>
                          <p className="text-xs text-zinc-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5"><RoleBadge role={user.role} /></td>
                    <td className="px-5 py-3.5 text-zinc-600">{user.phone}</td>
                    <td className="px-5 py-3.5"><StatusBadge isActive={user.isActive} /></td>
                    <td className="px-5 py-3.5 text-zinc-400">{formatDateOnly(user.createdAt)}</td>
                    <td className="px-5 py-3.5">
                      <UserMenu
                        user={user}
                        open={openMenuId === user.id}
                        onToggle={() => setOpenMenuId(openMenuId === user.id ? null : user.id)}
                        onEdit={() => openEdit(user)}
                        onToggleStatus={() => { setToggleUser(user); setOpenMenuId(null); }}
                        onResetPassword={() => openReset(user)}
                        isLast={index >= users.length - 2}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-zinc-100 md:hidden">
              {users.map((user, index) => (
                <div key={user.id} className="flex items-start justify-between px-4 py-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={user.name} imageUrl={user.profileImageUrl} className="h-9 w-9" />
                    <div className="space-y-1">
                      <p className="font-medium text-zinc-900">{user.name}</p>
                      <p className="text-xs text-zinc-400">{user.email}</p>
                      <div className="flex items-center gap-2">
                        <RoleBadge role={user.role} />
                        <StatusBadge isActive={user.isActive} />
                      </div>
                    </div>
                  </div>
                  <UserMenu
                    user={user}
                    open={openMenuId === user.id}
                    onToggle={() => setOpenMenuId(openMenuId === user.id ? null : user.id)}
                    onEdit={() => openEdit(user)}
                    onToggleStatus={() => { setToggleUser(user); setOpenMenuId(null); }}
                    onResetPassword={() => openReset(user)}
                    isLast={index >= users.length - 2}
                  />
                </div>
              ))}
            </div>

            {/* Pagination */}
            <PaginationBar pagination={pagination} onPageChange={handlePageChange} />
          </>
        )}
      </div>

      {/* ── Create User Modal ──────────────────────────────────────────────── */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Staff Member" description="Create a new staff account">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-zinc-500">Full Name</label>
              <input type="text" required value={createForm.name}
                onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-500">Email</label>
              <input type="email" required value={createForm.email}
                onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-500">Phone</label>
              <input type="text" required value={createForm.phone}
                onChange={e => setCreateForm(f => ({ ...f, phone: e.target.value }))}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-500">Role</label>
              <Select
                value={createForm.role}
                onChange={(v) => setCreateForm(f => ({ ...f, role: v as Role }))}
                options={ROLES.map(r => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) }))}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-500">Password</label>
            <input type="password" required value={createForm.password}
              onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none" />
          </div>
          {createError && <p className="text-xs text-red-600">{createError}</p>}
          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setCreateOpen(false)} disabled={createLoading}>Cancel</Button>
            <Button type="submit" className="flex-1" disabled={createLoading}>
              {createLoading ? <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />Creating...</span> : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Edit User Modal ────────────────────────────────────────────────── */}
      <Modal open={!!editUser} onClose={closeEdit} title="Edit Staff Member" description={editUser?.email} className="max-w-2xl">
        {editDraft ? (
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-sm font-semibold text-zinc-900">Profile Photo</h3>
                <ProfileImageField
                  name={editDraft.values.name}
                  imageUrl={editDraft.imageUrl}
                  accessToken={accessToken}
                  editing
                  disabled={editLoading}
                  onChange={(url) => setEditDraft((d) => (d ? { ...d, imageUrl: url } : d))}
                />
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-sm font-semibold text-zinc-900">Account</h3>
                <label className="mb-1 block text-xs text-zinc-500">Role</label>
                <Select
                  value={editDraft.role}
                  onChange={(v) => setEditDraft((d) => (d ? { ...d, role: v as Role } : d))}
                  options={ROLES.map((r) => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) }))}
                  disabled={editLoading}
                />
              </div>

              <ProfileSections
                fields={PROFILE_FIELDS}
                values={editDraft.values}
                editing
                isEditable={(field) => !field.readOnly}
                onChange={updateEditValue}
                disabled={editLoading}
              />
            </div>

            {editError && <p className="text-xs text-red-600">{editError}</p>}
            <div className="flex gap-3 pt-1">
              <Button type="button" variant="outline" className="flex-1" onClick={closeEdit} disabled={editLoading}>Cancel</Button>
              <Button type="submit" className="flex-1" disabled={editLoading}>
                {editLoading ? <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />Saving...</span> : "Save Changes"}
              </Button>
            </div>
          </form>
        ) : editError ? (
          <div className="space-y-4">
            <p className="text-sm text-red-600">{editError}</p>
            <Button type="button" variant="outline" className="w-full" onClick={closeEdit}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4" aria-busy="true">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl bg-zinc-100" />
            ))}
          </div>
        )}
      </Modal>

      {/* ── Reset Password Modal ───────────────────────────────────────────── */}
      <Modal open={!!resetUser} onClose={() => setResetUser(null)} title="Reset Password" description={`Set a new password for ${resetUser?.name}`}>
        <form onSubmit={handleReset} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-500">New Password</label>
            <input type="password" value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none" />
            <p className="mt-1 text-xs text-zinc-400">Min 8 characters, one uppercase letter, one number.</p>
          </div>
          {resetError && <p className="text-xs text-red-600">{resetError}</p>}
          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setResetUser(null)} disabled={resetLoading}>Cancel</Button>
            <Button type="submit" variant="destructive" className="flex-1" disabled={resetLoading}>
              {resetLoading ? <span className="flex items-center gap-2"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />Resetting...</span> : "Reset Password"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Toggle Status Confirm ──────────────────────────────────────────── */}
      <ConfirmModal
        open={!!toggleUser}
        onClose={() => setToggleUser(null)}
        onConfirm={handleToggle}
        title={toggleUser?.isActive ? "Deactivate Account" : "Activate Account"}
        description={toggleUser?.isActive
          ? `${toggleUser?.name} will no longer be able to log in.`
          : `${toggleUser?.name} will be able to log in again.`}
        confirmLabel={toggleUser?.isActive ? "Deactivate" : "Activate"}
        variant={toggleUser?.isActive ? "danger" : "default"}
        loading={toggleLoading}
      />
    </div>
  );
}

// ── User Action Menu ──────────────────────────────────────────────────────────

function UserMenu({ user, open, onToggle, onEdit, onToggleStatus, onResetPassword, isLast }: {
  user: User;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onResetPassword: () => void;
  isLast: boolean;
}) {
  return (
    <div className="relative">
      <button
        onClick={onToggle}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div className={`absolute right-0 z-50 min-w-40 rounded-xl border border-zinc-200 bg-white py-1 shadow-lg ${isLast ? "bottom-9" : "top-9"}`}>
          <button onClick={onEdit}
            className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50">
            <ShieldCheck className="h-4 w-4" /> Edit
          </button>
          <button onClick={onResetPassword}
            className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50">
            <KeyRound className="h-4 w-4" /> Reset Password
          </button>
          <button onClick={onToggleStatus}
            className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-zinc-50 ${user.isActive ? "text-red-600" : "text-green-600"}`}>
            {user.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
            {user.isActive ? "Deactivate" : "Activate"}
          </button>
        </div>
      )}
    </div>
  );
}
