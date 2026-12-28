import axios, { type InternalAxiosRequestConfig } from "axios";
import { API_URL as BASE_URL, clearSession, getAccessToken, getRefreshToken, saveSession } from "./session";

export const API = axios.create({
  baseURL: BASE_URL,
  // Fail instead of hanging forever. Slow calls (AI) override this per request.
  timeout: 30_000,
});

// Attach the access token to every request.
API.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Several requests can hit "token expired" at the same moment (a page loads many queries at
 * once). They must NOT each start their own refresh: refresh tokens are rotated, so the second
 * refresh would use an already-used token and fail. All callers share one in-flight refresh.
 */
let refreshInFlight: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = getRefreshToken();
      if (!refreshToken) throw new Error("No refresh token");
      // Plain axios on purpose: this call must not go through the interceptor below.
      const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken }, { timeout: 15_000 });
      saveSession(data);
      return data.accessToken as string;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/** Session is gone: clear it and send the user to sign in, remembering where they were. */
function endSession() {
  clearSession();
  if (!window.location.pathname.startsWith("/auth")) {
    const here = window.location.pathname + window.location.search;
    window.location.assign(`/auth?redirect=${encodeURIComponent(here)}`);
  }
}

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as RetriableConfig | undefined;
    const status = error.response?.status;

    // Login, register, refresh etc. return 401 for a WRONG PASSWORD or invalid token. That is a
    // normal answer to show the user, not an expired session, so never try to refresh for them.
    const isAuthCall = original?.url?.startsWith("/auth/") ?? false;

    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return API(original);
      } catch {
        endSession();
        // fall through: the caller still receives the original error instead of a swallowed one
      }
    }

    return Promise.reject(error);
  }
);

export default API;
