"use client";

import "./globals.css";

/**
 * Last line of defence: runs only if the root layout itself crashes. It replaces the whole page,
 * so it must render its own <html> and <body>, and avoids depending on app components.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground">
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            The app couldn&apos;t load. Reloading usually fixes it.
          </p>
          {error.digest && <p className="font-mono text-xs text-muted-foreground">Reference: {error.digest}</p>}
          <button
            onClick={reset}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
