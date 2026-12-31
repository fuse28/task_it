"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";
import { AuthHeading, AuthLayout, AuthNotice } from "@/components/AuthLayout";
import { resetPassword } from "../services/auth.service";

type Values = { password: string; confirm: string };

function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const { register, handleSubmit, getValues, formState: { errors } } = useForm<Values>();
  const reset = useMutation({ mutationFn: (password: string) => resetPassword(token ?? "", password) });

  if (reset.isSuccess) {
    return (
      <div className="space-y-6 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success/10 text-success">
          <CheckCircle2Icon className="size-7" />
        </div>
        <AuthHeading
          title="Password changed"
          subtitle="You've been signed out on all devices. Sign in with your new password."
        />
        <Button asChild size="lg" variant="brand" className="w-full">
          <Link href="/auth">Sign in</Link>
        </Button>
      </div>
    );
  }

  if (!token) {
    return (
      <>
        <AuthHeading title="Reset link missing" />
        <AuthNotice tone="error">This page needs the link from your reset email. Request a new one below.</AuthNotice>
        <Button asChild size="lg" variant="brand" className="w-full">
          <Link href="/auth/forgot-password">Request a new link</Link>
        </Button>
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit((values) => reset.mutate(values.password))}>
      <AuthHeading title="Choose a new password" subtitle="You'll use it the next time you sign in." />
      {reset.error && (
        <AuthNotice tone="error">
          {reset.error.message}{" "}
          <Link href="/auth/forgot-password" className="font-medium text-primary hover:underline">
            Get a new link
          </Link>
        </AuthNotice>
      )}
      <div className="mb-4 grid gap-1.5">
        <Label htmlFor="password">New password</Label>
        <PasswordInput
          id="password"
          autoFocus
          autoComplete="new-password"
          placeholder="At least 8 characters"
          {...register("password", {
            required: "Password is required",
            minLength: { value: 8, message: "Password must be at least 8 characters" },
            maxLength: { value: 72, message: "Password must be at most 72 characters" },
          })}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>
      <div className="mb-2 grid gap-1.5">
        <Label htmlFor="confirm">Confirm new password</Label>
        <PasswordInput
          id="confirm"
          autoComplete="new-password"
          placeholder="Type it again"
          {...register("confirm", {
            validate: (value) => value === getValues("password") || "The passwords don't match",
          })}
        />
        {errors.confirm && <p className="text-sm text-destructive">{errors.confirm.message}</p>}
      </div>
      <Button type="submit" size="lg" variant="brand" disabled={reset.isPending} className="mt-5 w-full">
        {reset.isPending && <Spinner />}
        {reset.isPending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      {/* useSearchParams needs a Suspense boundary in the App Router. */}
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
