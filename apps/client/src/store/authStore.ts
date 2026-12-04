import { create } from "zustand";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "waiter" | "kitchen" | "delivery";
  profileImageUrl?: string | null;
}

interface LoginResponse {
  success: boolean;
  data: {
    accessToken: string;
    user: AuthUser;
  };
}

interface RefreshResponse {
  success: boolean;
  data: {
    accessToken: string;
    user: AuthUser;
  };
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
  updateUser: (partial: Partial<AuthUser>) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  isLoading: false,

  restoreSession: async () => {
    // Prevent double-invocation (React StrictMode fires effects twice in dev)
    if (get().isLoading || get().user) return;
    set({ isLoading: true });
    try {
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });

      if (response.ok) {
        const data = (await response.json()) as RefreshResponse;
        set({ user: data.data.user, accessToken: data.data.accessToken });
      }
      // On failure, leave user as null — layout will redirect to /login
    } catch {
      // Network error — leave user as null
    } finally {
      set({ isLoading: false });
    }
  },

  login: async (email: string, password: string) => {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(
        (errorBody as { message?: string }).message ??
          "Login failed. Please try again."
      );
    }

    const data = (await response.json()) as LoginResponse;
    set({ user: data.data.user, accessToken: data.data.accessToken });
  },

  updateUser: (partial) => {
    const current = get().user;
    if (!current) return;
    set({ user: { ...current, ...partial } });
  },

  logout: async () => {
    const { accessToken } = get();
    try {
      await fetch(`${API_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });
    } catch {
      // Swallow errors — clear state regardless
    } finally {
      set({ user: null, accessToken: null });
    }
  },
}));
