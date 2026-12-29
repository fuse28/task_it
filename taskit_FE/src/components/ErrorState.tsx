"use client";

import { AlertTriangleIcon, RotateCcwIcon, ShieldAlertIcon, SearchXIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getErrorMessage, getStatus, isNetworkError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

interface ErrorStateProps {
  /** The failure itself. Used to pick the icon, title and message automatically. */
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
  /** Extra action next to "Try again", e.g. a link back to the dashboard. */
  action?: React.ReactNode;
  className?: string;
}

/**
 * A friendly, consistent "this failed to load" panel. Pass `error` and it explains the likely
 * cause (offline, no access, missing, server problem); pass `onRetry` to offer a retry button.
 */
export function ErrorState({ error, title, message, onRetry, retrying, action, className }: ErrorStateProps) {
  const status = getStatus(error);
  const offline = isNetworkError(error);

  const Icon = offline ? WifiOffIcon : status === 403 ? ShieldAlertIcon : status === 404 ? SearchXIcon : AlertTriangleIcon;
  const heading =
    title ??
    (offline
      ? "You appear to be offline"
      : status === 403
        ? "You don't have access"
        : status === 404
          ? "We couldn't find that"
          : "Something went wrong");
  const body = message ?? (error ? getErrorMessage(error) : "Please try again in a moment.");

  return (
    <div
      role="alert"
      className={cn(
        "relative flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-soft",
        className
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/20">
        <Icon className="size-6" />
      </div>
      <h3 className="mt-5 text-[15px] font-semibold tracking-tight text-foreground">{heading}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>
      {(onRetry || action) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <Button onClick={onRetry} disabled={retrying} variant="outline">
              {retrying ? <Spinner /> : <RotateCcwIcon className="size-4" />}
              Try again
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
