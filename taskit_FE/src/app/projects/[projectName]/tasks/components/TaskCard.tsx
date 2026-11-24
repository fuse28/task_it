"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDue, isOverdue, priorityMeta } from "../taskMeta";
import type { TaskSummary } from "../types";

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

  return (
    <div
      onClick={onClick}
      className="cursor-pointer rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md"
    >
      <p className="text-sm font-medium text-foreground">{task.title}</p>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.description}</p>
      )}
      {(priority.id !== "none" || task.dueDate || labels.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {priority.id !== "none" && (
            <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", priority.className)}>
              {priority.label}
            </span>
          )}
          {task.dueDate && (
            <span
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium",
                overdue ? "bg-red-500/15 text-red-600 dark:text-red-400" : "bg-muted text-muted-foreground"
              )}
            >
              <CalendarIcon className="size-3" />
              {formatDue(task.dueDate)}
            </span>
          )}
          {labels.slice(0, 3).map((label) => (
            <span key={label} className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">
              {label}
            </span>
          ))}
          {labels.length > 3 && (
            <span className="text-[10px] text-muted-foreground">+{labels.length - 3}</span>
          )}
        </div>
      )}
      {assignees.length > 0 && (
        <div className="mt-2 flex -space-x-2">
          {assignees.slice(0, 3).map((member) => (
            <Avatar key={member.id} className="size-6 border-2 border-card">
              <AvatarFallback className="text-[10px]">
                {(member.name || member.email)[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
          ))}
          {assignees.length > 3 && (
            <div className="flex size-6 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] text-muted-foreground">
              +{assignees.length - 3}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
