import { isAxiosError } from "axios";

/**
 * One place that turns "something failed" into text a person can act on.
 * Handles axios errors (server replied, or did not), plain Errors, and unknown values.
 */

export function getStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}

/** The request never got an answer: offline, DNS, server down, CORS, etc. */
export function isNetworkError(error: unknown): boolean {
  return isAxiosError(error) && !error.response && error.code !== "ERR_CANCELED" && !isTimeout(error);
}

export function isTimeout(error: unknown): boolean {
  return isAxiosError(error) && (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT");
}

const BY_STATUS: Record<number, string> = {
  400: "That request wasn't valid. Please check your input.",
  401: "Your session has expired. Please sign in again.",
  403: "You don't have permission to do that.",
  404: "We couldn't find that. It may have been removed.",
  409: "That conflicts with something that already exists.",
  413: "That's too much data to send at once.",
  422: "That couldn't be processed. Please check your input.",
  429: "Too many requests. Please slow down and try again.",
};

/**
 * The best human-readable reason for a failure, or `fallback` when there is none.
 * Server messages win (our API returns safe, friendly text), then status defaults.
 */
export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (isAxiosError(error)) {
    if (isTimeout(error)) return "That took too long. Please try again.";
    if (isNetworkError(error)) return "Can't reach the server. Check your connection and try again.";

    const status = error.response?.status;
    const message = (error.response?.data as { message?: string | string[] } | undefined)?.message;

    if (Array.isArray(message) && message.length > 0) {
      // Validation errors arrive as a list; show the first few as one sentence.
      return message.slice(0, 3).map(capitalise).join(". ") + ".";
    }
    if (typeof message === "string" && message.trim()) return message;
    if (status && BY_STATUS[status]) return BY_STATUS[status];
    if (status && status >= 500) return "The server had a problem. Please try again in a moment.";
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
