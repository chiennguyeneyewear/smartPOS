import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/stores/auth-store";
import { SESSION_ENDED_MESSAGE } from "@/lib/session-message";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";

// On the live site the API is on another domain, so the sign-in cookie counts as "third-party": iPhone
// Safari throws it away, and the session would end as soon as the 15-minute access token expires. Sending
// only the sign-in calls through this site's own address (vercel.json forwards them) keeps it first-party.
// Always a full address, so axios never glues it onto the API base address.
export const AUTH_URL = new URL(
  window.location.hostname.endsWith(".vercel.app") ? "/api/v1/auth" : `${API_URL}/auth`,
  window.location.origin,
).href;

export const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { accessToken, activeBranchId } = useAuthStore.getState();
  if (accessToken) {
    config.headers.set("Authorization", `Bearer ${accessToken}`);
  }
  if (activeBranchId) {
    config.headers.set("X-Branch-Id", activeBranchId);
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  try {
    const response = await axios.post(
      `${AUTH_URL}/refresh`,
      {},
      { withCredentials: true },
    );
    const newToken = response.data.accessToken as string;
    useAuthStore.getState().setAccessToken(newToken, response.data.user);
    return newToken;
  } catch (error) {
    // Only an explicit refusal ends the session; a sleeping server or a dropped connection must not.
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // A failed login attempt (wrong password) also lands here; only announce it for a live session.
      const { accessToken, endSession, logout } = useAuthStore.getState();
      if (accessToken) endSession(SESSION_ENDED_MESSAGE);
      else logout();
    }
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.set("Authorization", `Bearer ${newToken}`);
        return apiClient(originalRequest);
      }
    }
    return Promise.reject(error);
  },
);
