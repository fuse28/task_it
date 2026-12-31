"use client";

import { useState } from "react";
import Link from "next/link";
import { MailCheckIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** "We sent you a link" screen, with a resend button (used after signup and "forgot password"). */
export function CheckYourEmail({
  email,
  message,
  onResend,
  onBack,
}: {
  email: string;
  message: string;
  onResend: () => Promise<unknown>;
  /** Back to sign-in; a button handler, or omitted to link to /auth. */
  onBack?: () => void;
}) {
  const [sending, setSending] = useState(false);

  async function resend() {
    setSending(true);
    try {
      await onResend();
      toast.success("Sent. Check your inbox.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <MailCheckIcon className="size-7" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          {message} <span className="font-medium text-foreground">{email}</span>.
        </p>
        <p className="text-xs text-muted-foreground">Can&apos;t find it? Look in your spam folder.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Button type="button" variant="outline" onClick={resend} disabled={sending}>
          {sending && <Spinner />}
          Send it again
        </Button>
        {onBack ? (
          <Button type="button" variant="ghost" onClick={onBack}>
            Back to sign in
          </Button>
        ) : (
          <Button variant="ghost" asChild>
            <Link href="/auth">Back to sign in</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
