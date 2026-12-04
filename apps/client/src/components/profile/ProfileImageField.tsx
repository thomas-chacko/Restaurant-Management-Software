"use client";

import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/button";

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface ProfileImageFieldProps {
  name: string;
  imageUrl: string | null;
  accessToken: string | null;
  editing: boolean;
  disabled?: boolean;
  onChange: (url: string | null) => void;
}

// Shows the avatar. In edit mode it uploads a new photo and reports the URL via onChange.
// The URL is only saved when the parent form is saved.
export function ProfileImageField({ name, imageUrl, accessToken, editing, disabled, onChange }: ProfileImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Use a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image must be 5MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch(`${API_URL}/api/upload/profile-image`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken ?? ""}` },
        body: formData,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        throw new Error(body.error ?? body.message ?? "Upload failed.");
      }
      const data = (await res.json()) as { success: boolean; data: { url: string } };
      onChange(data.data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const busy = disabled || uploading;

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <Avatar name={name} imageUrl={imageUrl} className="h-20 w-20 text-lg" />

      {editing && (
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(",")}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <Camera className="h-4 w-4" />
            {uploading ? "Uploading..." : "Change photo"}
          </Button>
          {imageUrl && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => onChange(null)}
              disabled={busy}
            >
              <Trash2 className="h-4 w-4" />
              Remove
            </Button>
          )}
        </div>
      )}

      {error && <p className="w-full text-center text-xs text-red-600 sm:text-left">{error}</p>}
    </div>
  );
}
