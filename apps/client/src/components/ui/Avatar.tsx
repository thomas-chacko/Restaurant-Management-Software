"use client";

import Image from "next/image";
import { cn, getInitials } from "@/lib/utils";

interface AvatarProps {
  name?: string | null;
  imageUrl?: string | null;
  className?: string;
}

/**
 * Profile picture with initials fallback (e.g. "TC" for Thomas Chacko).
 * Size and text style can be set through `className`.
 */
export function Avatar({ name, imageUrl, className }: AvatarProps) {
  return (
    <div
      className={cn(
        "relative flex h-10 w-10 shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-zinc-900 text-xs font-semibold text-white",
        className
      )}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={name ?? "Profile picture"}
          fill
          sizes="64px"
          className="object-cover"
        />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}
