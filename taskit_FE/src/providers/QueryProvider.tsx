"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { getStatus } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

/** Don't retry things that will fail the same way again (bad input, no permission, not found). */
function shouldRetryQuery(failureCount: number, error: unknown) {
  const status = getStatus(error);
  if (status && status >= 400 && status < 500) return false;
  return failureCount < 2; // network blips and 5xx get two more tries (with backoff below)
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          // Initial-load failures are shown by each screen's own error state (with a retry button).
          // This handles the other case: data is on screen but a background refresh failed.
          onError: (error, query) => {
            if (query.state.data !== undefined) notifyError(error, "Couldn't refresh the latest data");
          },
        }),
        mutationCache: new MutationCache({
          // Surface failures of mutations that did not ask to handle their own errors.
          // Opt out with `meta: { silent: true }` on a mutation that shows its own message.
          onError: (error, _vars, _ctx, mutation) => {
            const handled = mutation.options.onError !== undefined || mutation.meta?.silent === true;
            if (!handled && mutation.meta?.errorTitle) notifyError(error, String(mutation.meta.errorTitle));
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            retry: shouldRetryQuery,
            retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
            refetchOnWindowFocus: false,
          },
          // Never auto-retry writes: a retried "create" can create twice.
          mutations: { retry: false },
        },
      })
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
