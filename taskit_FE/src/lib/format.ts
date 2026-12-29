/** Shared formatting for dates and people, so every screen shows them the same way. */

/** "Dec 29, 2026" (or "Dec 29" with withYear = false). */
export function formatDate(iso: string, withYear = true): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(withYear && { year: "numeric" }),
  });
}

/** Date and time in the user's locale, e.g. for comments. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString();
}

/** "just now", "5m ago", "3h ago", "2d ago", then a short date after a week. */
export function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days}d ago` : formatDate(iso, false);
}

/** What to call a person: their name, or their email if they have no name. */
export function displayName(person: { name?: string | null; email: string }): string {
  return person.name || person.email;
}
