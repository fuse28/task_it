/** Reads ?redirect= from the current URL, accepting only same-site paths. */
export function getSafeRedirect(fallback = "/dashboard"): string {
  if (typeof window === "undefined") return fallback;
  const target = new URLSearchParams(window.location.search).get("redirect");
  return isSafePath(target) ? target : fallback;
}

function isSafePath(target: string | null): target is string {
  return !!target && target.startsWith("/") && !target.startsWith("//") && !target.includes("\\");
}

const AFTER_CONFIRM = "taskit.afterConfirm";

/**
 * Remembers where a new user was heading (e.g. an invitation) while they confirm their email.
 * The confirmation link opens a fresh page without ?redirect=, so it's kept in this browser.
 */
export function rememberRedirectForConfirm() {
  const target = new URLSearchParams(window.location.search).get("redirect");
  if (isSafePath(target)) localStorage.setItem(AFTER_CONFIRM, target);
  else localStorage.removeItem(AFTER_CONFIRM);
}

/** Returns (once) the page remembered by rememberRedirectForConfirm, or the fallback. */
export function takeRedirectAfterConfirm(fallback = "/dashboard"): string {
  const target = localStorage.getItem(AFTER_CONFIRM);
  localStorage.removeItem(AFTER_CONFIRM);
  return isSafePath(target) ? target : fallback;
}
