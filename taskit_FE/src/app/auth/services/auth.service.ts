import API from "@/lib/interceptor";
import { isAxiosError } from "axios";
import { getErrorMessage } from "@/lib/errors";
import { saveSession } from "@/lib/session";

export interface UserRegistrationData {
  name: string;
  email: string;
  password: string;
  accountType: "personal" | "organization";
}

export interface LoginCredentials {
  email: string;
  password: string;
}

interface SessionResponse {
  user: { id: number; email: string; name: string | null; accountType: string };
  accessToken: string;
  refreshToken: string;
}

/** An auth failure with a message the form can show, plus the server's reason code if it sent one. */
export class AuthError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

/** Runs an auth call and rethrows failures as an AuthError. */
async function authCall<T>(request: () => Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    return (await request()).data;
  } catch (error) {
    const code = isAxiosError(error) ? (error.response?.data as { code?: string } | undefined)?.code : undefined;
    throw new AuthError(getErrorMessage(error, fallback), code);
  }
}

/** Creates the account and emails a confirmation link. The user signs in after confirming. */
export const registerUser = (userDetails: UserRegistrationData) =>
  authCall(() => API.post("/auth/register", userDetails), "Registration failed. Please try again.");

/** Emails a new confirmation link (the answer is the same whether or not the account exists). */
export const resendVerification = (email: string) =>
  authCall(() => API.post("/auth/resend-verification", { email }), "Couldn't send the email. Please try again.");

/**
 * Confirms the address. The password chosen at signup is required (so a link from someone
 * else's signup of this address is useless), and on success the user is signed in.
 */
export async function verifyEmail(token: string, password: string) {
  const data = await authCall(
    () => API.post<SessionResponse>("/auth/verify-email", { token, password }),
    "Couldn't confirm your email."
  );
  saveSession(data);
  return data;
}

/** Emails a password reset link (the answer is the same whether or not the account exists). */
export const forgotPassword = (email: string) =>
  authCall(() => API.post("/auth/forgot-password", { email }), "Couldn't send the email. Please try again.");

export const resetPassword = (token: string, password: string) =>
  authCall(() => API.post("/auth/reset-password", { token, password }), "Couldn't reset your password.");

export async function loginUser(credentials: LoginCredentials) {
  const data = await authCall(() => API.post<SessionResponse>("/auth/login", credentials), "Login failed. Please try again.");
  saveSession(data);
  return data;
}

export async function googleLogin(idToken: string) {
  const data = await authCall(() => API.post<SessionResponse>("/auth/googleSignin", { idToken }), "Google login failed");
  saveSession(data);
  return data;
}
