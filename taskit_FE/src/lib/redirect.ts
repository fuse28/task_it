/** Reads ?redirect= from the current URL, accepting only same-site paths. */
export function getSafeRedirect(fallback = "/dashboard"): string {
  if (typeof window === "undefined") return fallback;
  const target = new URLSearchParams(window.location.search).get("redirect");
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.includes("\\")) {
    return fallback;
  }
  return target;
}
