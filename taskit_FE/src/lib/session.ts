import axios from "axios";
import type { QueryClient } from "@tanstack/react-query";

/** The backend address. One place, so the API client and session calls always agree. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const ACCESS = "accessToken";
const REFRESH = "refreshToken";

export const getAccessToken = () => localStorage.getItem(ACCESS);
export const getRefreshToken = () => localStorage.getItem(REFRESH);
export const hasSession = () => !!getAccessToken();

export function saveSession(tokens: { accessToken: string; refreshToken: string }) {
  localStorage.setItem(ACCESS, tokens.accessToken);
  localStorage.setItem(REFRESH, tokens.refreshToken);
}

export function clearSession() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}

/**
 * Sign out: revoke the refresh token on the server (best effort), forget the tokens, and drop all
 * cached data. Without clearing the cache, the next person to sign in on this tab would briefly
 * see the previous user's name and projects.
 */
export async function signOut(queryClient: QueryClient) {
  const refreshToken = getRefreshToken();
  clearSession();
  queryClient.clear();
  if (refreshToken) {
    await axios.post(`${API_URL}/auth/logout`, { refreshToken }, { timeout: 10_000 }).catch(() => undefined);
  }
}
