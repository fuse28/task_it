"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { AuthHeading, AuthLayout, AuthNotice } from "@/components/AuthLayout";
import { CheckYourEmail } from "../components/CheckYourEmail";
import { forgotPassword } from "../services/auth.service";

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>();
  const send = useMutation({
    mutationFn: (email: string) => forgotPassword(email),
    onSuccess: (_data, email) => setSentTo(email),
  });

  return (
    <AuthLayout>
      {sentTo ? (
        <CheckYourEmail
          email={sentTo}
          message="If there's a TaskIt account for this address, we've sent a link to reset your password to"
          onResend={() => forgotPassword(sentTo)}
        />
      ) : (
        <form onSubmit={handleSubmit((values) => send.mutate(values.email.trim()))}>
          <AuthHeading
            title="Forgot your password?"
            subtitle="Enter the email you sign in with and we'll send you a link to choose a new one."
          />
          {send.error && <AuthNotice tone="error">{send.error.message}</AuthNotice>}
          <div className="mb-2 grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoFocus
              autoComplete="email"
              placeholder="you@example.com"
              {...register("email", {
                required: "Email is required",
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email" },
              })}
            />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <Button type="submit" size="lg" variant="brand" disabled={send.isPending} className="mt-5 w-full">
            {send.isPending && <Spinner />}
            {send.isPending ? "Sending…" : "Send reset link"}
          </Button>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Remembered it?{" "}
            <Link href="/auth" className="font-medium text-primary hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
