"use client";

import { Suspense, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2Icon, MailWarningIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AuthLayout } from "@/components/AuthLayout";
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
  const verify = useMutation({ mutationFn: (t: string) => verifyEmail(t) });
  // A link works once, so send it once (React runs effects twice in development).
  const sent = useRef(false);

  useEffect(() => {
    if (token && !sent.current) {
      sent.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  if (!token) {
    return <Result icon={<MailWarningIcon className="size-7" />} tone="error" title="Link missing" text="Open the confirmation link from your email. You can ask for a new one when you sign in." />;
  }
  if (verify.isSuccess) {
    return <Result icon={<CheckCircle2Icon className="size-7" />} tone="success" title="Email confirmed" text="Your account is ready. Sign in to get started." />;
  }
  if (verify.isError) {
    return <Result icon={<MailWarningIcon className="size-7" />} tone="error" title="Couldn't confirm your email" text={verify.error.message} />;
  }
  return <Result icon={<Spinner className="size-7" />} tone="neutral" title="Confirming your email…" text="This only takes a moment." />;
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
