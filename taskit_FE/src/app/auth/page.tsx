"use client";

import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { getSafeRedirect, rememberRedirectForConfirm } from "@/lib/redirect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { AuthHeading, AuthLayout, AuthNotice } from "@/components/AuthLayout";
import { CheckYourEmail } from "./components/CheckYourEmail";
import {
  AuthError,
  registerUser,
  loginUser,
  resendVerification,
  UserRegistrationData,
  LoginCredentials,
  googleLogin,
} from "./services/auth.service";

type AccountType = "personal" | "organization";

type FormValues = {
  name: string;
  email: string;
  password: string;
  accountType?: AccountType;
};

export default function Auth() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  /** Set after signup: the address the confirmation link was sent to. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  /** Set when a login fails only because the email isn't confirmed yet. */
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
    reset,
  } = useForm<FormValues>({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      accountType: undefined,
    },
    mode: "onBlur",
  });

  // Registration mutation
  const registerMutation = useMutation({
    mutationFn: (userData: UserRegistrationData) => registerUser(userData),
    onSuccess: (_data, userData) => {
      rememberRedirectForConfirm(); // e.g. back to the invitation after confirming
      setSentTo(userData.email);
      setMode("login");
      reset({ name: "", email: userData.email, password: "", accountType: undefined });
    },
    onError: (error: Error) => {
      setError("root", { message: error.message });
    },
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => loginUser(credentials),
    onSuccess: () => {
      queryClient.clear(); // never show data cached for a previous account
      router.push(getSafeRedirect());
    },
    onError: (error: Error, credentials) => {
      setUnconfirmedEmail(
        error instanceof AuthError && error.code === "EMAIL_NOT_VERIFIED" ? credentials.email : null
      );
      setError("root", { message: error.message });
    },
  });

  const resendMutation = useMutation({
    mutationFn: (email: string) => resendVerification(email),
    onSuccess: (_data, email) => {
      clearErrors();
      setUnconfirmedEmail(null);
      setSentTo(email);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const googleMutation = useMutation({
    mutationFn: (idToken: string) => googleLogin(idToken),
    onSuccess: () => {
      queryClient.clear();
      router.push(getSafeRedirect());
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  // Initialize Google Identity Services and render the button
  useEffect(() => {
    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const renderGoogleButton = () => {
      const googleWindow = window as unknown as {
        google?: {
          accounts: {
            id: {
              initialize: (config: {
                client_id: string;
                callback: (response: { credential?: string }) => void;
                ux_mode: string;
              }) => void;
              renderButton: (target: HTMLElement, options: Record<string, unknown>) => void;
            };
          };
        };
      };
      const googleApi = googleWindow.google?.accounts?.id;
      if (!googleApi || !googleClientId) return false;

      googleApi.initialize({
        client_id: googleClientId,
        callback: (response) => {
          const idToken = response?.credential;
          if (idToken) {
            googleMutation.mutate(idToken);
          }
        },
        ux_mode: "popup",
      });

      const target = document.getElementById("googleSignInDiv");
      if (target) {
        googleApi.renderButton(target, {
          theme: "outline",
          size: "large",
          width: 320,
          shape: "rectangular",
          text: "signin_with",
        });
        return true;
      }
      return false;
    };

    // Try immediately, then retry a few times in case the script hasn't loaded yet
    if (renderGoogleButton()) return;
    const interval = setInterval(() => {
      if (renderGoogleButton()) {
        clearInterval(interval);
      }
    }, 300);
    const timeout = setTimeout(() => clearInterval(interval), 5000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [googleMutation]);

  async function onSubmit(values: FormValues) {
    clearErrors();
    setUnconfirmedEmail(null);

    if (mode === "signup") {
      // Prepare user data for registration
      const userData: UserRegistrationData = {
        name: values.name,
        email: values.email,
        password: values.password,
        accountType: values.accountType!,
      };

      // Call registration mutation
      registerMutation.mutate(userData);
    } else {
      // Prepare credentials for login
      const credentials: LoginCredentials = {
        email: values.email,
        password: values.password,
      };

      // Call login mutation
      loginMutation.mutate(credentials);
    }
  }

  function switchToSignup() {
    setMode("signup");
    setUnconfirmedEmail(null);
    clearErrors();
  }

  function switchToLogin() {
    setMode("login");
    clearErrors();
  }

  if (sentTo) {
    return (
      <AuthLayout>
        <CheckYourEmail
          email={sentTo}
          message="To finish signing up, open the confirmation link we sent to"
          onResend={() => resendVerification(sentTo)}
          onBack={() => setSentTo(null)}
        />
      </AuthLayout>
    );
  }

  const isBusy = isSubmitting || registerMutation.isPending || loginMutation.isPending;

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit(onSubmit)}>
        <AuthHeading
          title={mode === "signup" ? "Create your account" : "Welcome back"}
          subtitle={mode === "signup" ? "Start organising your projects in minutes." : "Log in to pick up where you left off."}
        />

        {"root" in errors && errors.root?.message && (
          <AuthNotice tone="error">
            {errors.root.message}
            {unconfirmedEmail && (
              <button
                type="button"
                onClick={() => resendMutation.mutate(unconfirmedEmail)}
                disabled={resendMutation.isPending}
                className="mt-1.5 block font-medium text-primary hover:underline disabled:opacity-60"
              >
                {resendMutation.isPending ? "Sending…" : "Send the confirmation email again"}
              </button>
            )}
          </AuthNotice>
        )}

        {mode === "signup" && (
          <div className="mb-4 space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="accountType">Account Type</Label>
              <select
                id="accountType"
                {...register("accountType", {
                  required:
                    mode === "signup" ? "Please select an account type" : false,
                })}
                className="border-input bg-card h-10 w-full rounded-lg border px-3 py-1 text-sm shadow-xs outline-none hover:border-ring/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                defaultValue=""
              >
                <option value="" disabled>
                  Select account type
                </option>
                <option value="personal">Personal</option>
                <option value="organization">Organization</option>
              </select>
              {errors.accountType && (
                <p className="text-sm text-destructive">{errors.accountType.message}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                type="text"
                {...register("name", { required: "Name is required" })}
                placeholder="Your name"
              />
              {errors.name && (
                <p className="text-sm text-destructive">{errors.name.message}</p>
              )}
            </div>
          </div>
        )}

        <div className="mb-4 grid gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            {...register("email", {
              required: "Email is required",
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Enter a valid email",
              },
            })}
            placeholder="you@example.com"
            autoComplete="email"
          />
          {errors.email && (
            <p className="text-sm text-destructive">{errors.email.message}</p>
          )}
        </div>

        <div className="mb-2 grid gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            {mode === "login" && (
              <Link href="/auth/forgot-password" className="text-xs font-medium text-primary hover:underline">
                Forgot password?
              </Link>
            )}
          </div>
          <PasswordInput
            id="password"
            {...register("password", {
              required: "Password is required",
              // Only new passwords have a length rule; older accounts may have shorter ones.
              minLength:
                mode === "signup"
                  ? { value: 8, message: "Password must be at least 8 characters" }
                  : undefined,
            })}
            placeholder={mode === "signup" ? "Create a password" : "••••••••"}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
          {errors.password && (
            <p className="text-sm text-destructive">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" size="lg" variant="brand" disabled={isBusy} className="mt-5 w-full">
          {isBusy
            ? mode === "signup"
              ? "Signing up…"
              : "Signing in…"
            : mode === "signup"
            ? "Sign up"
            : "Login"}
        </Button>

        <div className="mt-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <div className="mt-4 flex justify-center">
          <div id="googleSignInDiv" />
        </div>

        {mode === "login" ? (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <button
              type="button"
              onClick={switchToSignup}
              className="font-medium text-primary hover:underline"
            >
              Sign up
            </button>
          </p>
        ) : (
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <button
              type="button"
              onClick={switchToLogin}
              className="font-medium text-primary hover:underline"
            >
              Log in
            </button>
          </p>
        )}
      </form>
    </AuthLayout>
  );
}
