"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2Icon, MailWarningIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthHeading, AuthLayout, AuthNotice } from "@/components/AuthLayout";
import { takeRedirectAfterConfirm } from "@/lib/redirect";
import { verifyEmail } from "../services/auth.service";

function Result({
  icon,
  tone,
  title,
  text,
}: {
  icon: React.ReactNode;
  tone: "success" | "error" | "neutral";
  title: string;
  text: string;
}) {
  const ring = { success: "bg-success/10 text-success", error: "bg-destructive/10 text-destructive", neutral: "bg-primary/10 text-primary" }[tone];
  return (
    <div className="space-y-6 text-center">
      <div className={`mx-auto flex size-14 items-center justify-center rounded-2xl ${ring}`}>{icon}</div>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {tone !== "neutral" && (
        <Button asChild size="lg" variant="brand" className="w-full">
          <Link href="/auth">{tone === "success" ? "Continue to sign in" : "Back to sign in"}</Link>
        </Button>
      )}
    </div>
  );
}

function VerifyEmail() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<{ password: string }>();
  const verify = useMutation({
    mutationFn: (password: string) => verifyEmail(token ?? "", password),
    onSuccess: () => {
      queryClient.clear(); // never show data cached for a previous account
      router.push(takeRedirectAfterConfirm());
    },
  });

  if (!token) {
    return <Result icon={<MailWarningIcon className="size-7" />} tone="error" title="Link missing" text="Open the confirmation link from your email. You can ask for a new one when you sign in." />;
  }
  if (verify.isSuccess) {
    return <Result icon={<CheckCircle2Icon className="size-7" />} tone="neutral" title="Email confirmed" text="Signing you in…" />;
  }

  // The password is asked for so that only the person who signed up can finish it: a link
  // from someone else's signup of this address is useless without their password.
  return (
    <form onSubmit={handleSubmit((values) => verify.mutate(values.password))}>
      <AuthHeading title="Confirm your email" subtitle="Enter the password you chose when you signed up." />
      {verify.error && <AuthNotice tone="error">{verify.error.message}</AuthNotice>}
      <div className="mb-2 grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          autoFocus
          autoComplete="current-password"
          {...register("password", { required: "Password is required" })}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>
      <Button type="submit" size="lg" variant="brand" disabled={verify.isPending} className="mt-5 w-full">
        {verify.isPending && <Spinner />}
        {verify.isPending ? "Confirming…" : "Confirm and sign in"}
      </Button>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Didn&apos;t sign up?{" "}
        <Link href="/auth" className="font-medium text-primary hover:underline">
          Go to sign in
        </Link>
      </p>
    </form>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthLayout>
      <Suspense fallback={null}>
        <VerifyEmail />
      </Suspense>
    </AuthLayout>
  );
}
