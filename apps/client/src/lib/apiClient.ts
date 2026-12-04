import { useAuthStore } from "@/store/authStore";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export class AuthError extends Error {
  constructor(message = "Session expired. Please log in again.") {
    super(message);
    this.name = "AuthError";
  }
}

type ApiFetchOptions = Omit<RequestInit, "headers"> & {
  accessToken?: string | null;
  headers?: Record<string, string>;
};

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { accessToken, headers = {}, ...rest } = options;

  const buildHeaders = (token?: string | null): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json", ...headers };
    if (token) {
      h["Authorization"] = `Bearer ${token}`;
    }
    return h;
  };

  const url = `${API_URL}${path}`;

  const response = await fetch(url, {
    ...rest,
    headers: buildHeaders(accessToken),
  });

  if (response.status !== 401) {
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({})) as { error?: string; message?: string };
      throw new Error(errorBody.error ?? errorBody.message ?? `Request failed: ${response.status}`);
    }
    return response.json() as Promise<T>;
  }

  // 401 — attempt a token refresh
  const refreshResponse = await fetch(`${API_URL}/api/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });

  if (!refreshResponse.ok) {
    // Refresh token is invalid/expired - clear auth state
    useAuthStore.setState({ accessToken: null, user: null });
    throw new AuthError();
  }

  const refreshData = (await refreshResponse.json()) as { success: boolean; data: { accessToken: string; user: { id: string; name: string; email: string; role: string } } };
  const newToken = refreshData.data.accessToken;

  // Update the auth store with the new token
  useAuthStore.setState({ 
    accessToken: newToken,
    user: refreshData.data.user as { id: string; name: string; email: string; role: "admin" | "manager" | "waiter" | "kitchen" | "delivery" }
  });

  // Retry original request with the new token
  const retryResponse = await fetch(url, {
    ...rest,
    headers: buildHeaders(newToken),
  });

  if (!retryResponse.ok) {
    const errorBody = await retryResponse.json().catch(() => ({})) as { error?: string; message?: string };
    throw new Error(errorBody.error ?? errorBody.message ?? `Request failed: ${retryResponse.status}`);
  }

  return retryResponse.json() as Promise<T>;
}
