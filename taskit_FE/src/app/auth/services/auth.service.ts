import API from "@/lib/interceptor";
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

/** Runs an auth call and rethrows failures as an Error with a message the form can show. */
async function authCall<T>(request: () => Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    return (await request()).data;
  } catch (error) {
    throw new Error(getErrorMessage(error, fallback));
  }
}

/** Creates the account. The user signs in afterwards. */
export const registerUser = (userDetails: UserRegistrationData) =>
  authCall(() => API.post("/auth/register", userDetails), "Registration failed. Please try again.");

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
