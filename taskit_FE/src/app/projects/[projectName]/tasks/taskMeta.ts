export type Priority = "none" | "low" | "medium" | "high" | "urgent";

export const PRIORITIES: { id: Priority; label: string; className: string }[] = [
  { id: "none", label: "No priority", className: "" },
  { id: "low", label: "Low", className: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  { id: "medium", label: "Medium", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  { id: "high", label: "High", className: "bg-orange-500/15 text-orange-600 dark:text-orange-400" },
  { id: "urgent", label: "Urgent", className: "bg-red-500/15 text-red-600 dark:text-red-400" },
];

export function priorityMeta(priority?: string) {
  return PRIORITIES.find((p) => p.id === priority) ?? PRIORITIES[0];
}

/** "2026-11-19T00:00:00Z" -> "2026-11-19" for <input type="date">. */
export function toDateInputValue(iso?: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export function isOverdue(iso?: string | null): boolean {
  if (!iso) return false;
  const due = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due.getTime() < today.getTime();
}

export function formatDue(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Dot colour per priority, shared by cards, lists and the task panel. */
export const PRIORITY_DOT: Record<string, string> = {
  none: "bg-border",
  low: "bg-info",
  medium: "bg-warning",
  high: "bg-orange-500",
  urgent: "bg-destructive",
};
