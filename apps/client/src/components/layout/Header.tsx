"use client";

import { Menu } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { Avatar } from "@/components/ui/Avatar";

interface HeaderProps {
  title: string;
  description?: string;
  onMenuClick: () => void;
}

export function Header({ title, description, onMenuClick }: HeaderProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  return (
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

        {/* Right: User */}
        <div className="flex items-center gap-2 md:gap-4">
          {/* User avatar - click to go to profile */}
          <button
            onClick={() => router.push("/profile")}
            aria-label="Go to profile"
            title="Go to Profile"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-105"
          >
            <Avatar name={user?.name} imageUrl={user?.profileImageUrl} />
          </button>
        </div>
      </div>
    </header>
  );
}
