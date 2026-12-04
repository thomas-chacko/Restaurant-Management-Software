"use client";

import { useEffect, useState } from "react";
import { Pencil, User } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { apiFetch } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/Avatar";
import { toast } from "@/components/ui/Toast";
import { ProfileSections } from "@/components/profile/ProfileSections";
import { ProfileImageField } from "@/components/profile/ProfileImageField";
import {
  PROFILE_FIELDS,
  buildProfilePayload,
  toFormValues,
  type ProfileFieldDef,
  type ProfileFieldKey,
  type ProfileFormValues,
  type UserProfile,
} from "@/components/profile/profileFields";

// ── Types ────────────────────────────────────────────────────────────────────

interface ProfileResponse {
  success: boolean;
  data: UserProfile;
}

interface Draft {
  values: ProfileFormValues;
  imageUrl: string | null;
}

// Employees can edit only their own contact, personal, address and emergency fields.
const isSelfEditable = (field: ProfileFieldDef) => field.selfEditable === true;

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUser = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const isAdmin = currentUser?.role === "admin";

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    apiFetch<ProfileResponse>("/api/auth/me", { accessToken })
      .then((res) => {
        if (!cancelled) setProfile(res.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load profile");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const visibleFields = PROFILE_FIELDS.filter((field) => isAdmin || !field.adminOnly);

  const startEdit = () => {
    if (!profile) return;
    setDraft({ values: toFormValues(profile), imageUrl: profile.profileImageUrl ?? null });
    setSaveError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft(null);
    setSaveError(null);
  };

  const updateDraftValue = (key: ProfileFieldKey, value: string) => {
    setDraft((d) => (d ? { ...d, values: { ...d.values, [key]: value } } : d));
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!profile || !draft || !accessToken) return;

    const payload = buildProfilePayload(
      toFormValues(profile),
      draft.values,
      visibleFields.filter(isSelfEditable),
    );
    if (draft.imageUrl !== (profile.profileImageUrl ?? null)) {
      payload.profileImageUrl = draft.imageUrl;
    }
    if (Object.keys(payload).length === 0) {
      cancelEdit();
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const res = await apiFetch<ProfileResponse>("/api/auth/me", {
        method: "PATCH",
        accessToken,
        body: JSON.stringify(payload),
      });
      const updated = { ...profile, ...res.data };
      setProfile(updated);
      updateUser({ name: updated.name, profileImageUrl: updated.profileImageUrl ?? null });
      cancelEdit();
      toast.success("Profile updated");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="mb-6 h-8 w-32 animate-pulse rounded bg-zinc-100" />
        <div className="grid gap-6 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-zinc-100" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 md:p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-4 md:p-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center">
          <User className="mx-auto mb-2 h-8 w-8 text-zinc-300" />
          <p className="text-sm text-zinc-400">Profile not found</p>
        </div>
      </div>
    );
  }

  const formValues = editing && draft ? draft.values : toFormValues(profile);

  return (
    <form onSubmit={handleSave} className="p-4 md:p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {!editing && (
            <Avatar name={profile.name} imageUrl={profile.profileImageUrl} className="h-16 w-16 text-lg" />
          )}
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold text-zinc-900">{profile.name}</h1>
            <p className="text-sm capitalize text-zinc-500">{profile.role}</p>
          </div>
        </div>

        {editing ? (
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-11" onClick={cancelEdit} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" className="h-11" disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        ) : (
          <Button type="button" className="h-11" onClick={startEdit}>
            <Pencil className="h-4 w-4" />
            Edit Profile
          </Button>
        )}
      </div>

      {saveError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">{saveError}</div>
      )}

      {editing && draft && (
        <section className="mb-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-zinc-900">Profile Photo</h2>
          <ProfileImageField
            name={profile.name}
            imageUrl={draft.imageUrl}
            accessToken={accessToken}
            editing
            disabled={saving}
            onChange={(url) => setDraft((d) => (d ? { ...d, imageUrl: url } : d))}
          />
        </section>
      )}

      <ProfileSections
        fields={visibleFields}
        values={formValues}
        editing={editing}
        isEditable={isSelfEditable}
        onChange={updateDraftValue}
        disabled={saving}
      />
    </form>
  );
}
