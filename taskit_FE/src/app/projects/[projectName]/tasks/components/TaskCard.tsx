"use client";

import { CalendarIcon, MessageSquareIcon } from "lucide-react";
import { AvatarStack } from "@/components/AvatarStack";
import { cn } from "@/lib/utils";
import { formatDue, isOverdue, priorityMeta } from "../taskMeta";
import type { TaskSummary } from "../types";

const PRIORITY_DOT: Record<string, string> = {
  low: "bg-info",
  medium: "bg-warning",
  high: "bg-orange-500",
  urgent: "bg-destructive",
};

export default function TaskCard({
  task,
  onClick,
}: {
  task: TaskSummary;
  onClick: () => void;
}) {
  const assignees = task.assignees ?? [];
  const priority = priorityMeta(task.priority);
  const labels = task.labels ?? [];
  const overdue = isOverdue(task.dueDate);
  const hasMeta = priority.id !== "none" || !!task.dueDate;

  return (
    <div
      onClick={onClick}
      className="group cursor-pointer rounded-xl border border-border bg-card p-3.5 shadow-xs transition-all duration-150 hover:-translate-y-px hover:border-primary/30 hover:shadow-soft"
    >
      {labels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {labels.slice(0, 3).map((label) => (
            <span
              key={label}
              className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
            >
              {label}
            </span>
          ))}
          {labels.length > 3 && (
            <span className="px-1 text-[10px] text-muted-foreground">+{labels.length - 3}</span>
          )}
        </div>
      )}

      <p className="text-sm leading-snug font-medium text-foreground">{task.title}</p>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{task.description}</p>
      )}

      {(hasMeta || assignees.length > 0) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {priority.id !== "none" && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground/80">
                <span className={cn("size-1.5 rounded-full", PRIORITY_DOT[priority.id] ?? "bg-border")} />
                {priority.label}
              </span>
            )}
            {task.dueDate && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                  overdue ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"
                )}
              >
                <CalendarIcon className="size-3" />
                {formatDue(task.dueDate)}
              </span>
            )}
          </div>
          {assignees.length > 0 && <AvatarStack people={assignees} size="sm" max={3} />}
        </div>
      )}
    </div>
  );
}

// Re-exported for places that want a consistent "comments" glyph next to cards later.
export { MessageSquareIcon as CommentGlyph };
