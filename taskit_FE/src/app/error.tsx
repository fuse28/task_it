"use client";

import { useEffect } from "react";
import Link from "next/link";
import { HomeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ErrorState";

/**
 * Catches any unexpected error while rendering a page, so people see a recovery screen
 * instead of a blank page. `reset` re-renders the failed part.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep the details for debugging; the screen itself stays friendly.
    console.error("Unhandled UI error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <ErrorState
          title="This page hit a problem"
          message="It's not you, it's us. Try again, and if it keeps happening, head back to the dashboard."
          onRetry={reset}
          action={
            <Button asChild variant="ghost">
              <Link href="/dashboard">
                <HomeIcon className="size-4" />
                Dashboard
              </Link>
            </Button>
          }
        />
        {error.digest && (
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Reference: <span className="font-mono">{error.digest}</span>
          </p>
        )}
      </div>
    </div>
  );
}
