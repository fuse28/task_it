import { toast } from "sonner";
import { getErrorMessage, getStatus } from "@/lib/errors";

/**
 * Show a failed action as a toast: the action in the title ("Failed to move task") and the
 * server's reason underneath ("That item no longer exists."), so people learn WHY, not just THAT.
 *
 * 401s are skipped on purpose: the API client already redirects to sign-in, and a toast on top
 * of a page change is just noise.
 */
export function notifyError(error: unknown, title: string) {
  if (getStatus(error) === 401) return;
  const reason = getErrorMessage(error, "");
  toast.error(title, reason && reason !== title ? { description: reason } : undefined);
}
