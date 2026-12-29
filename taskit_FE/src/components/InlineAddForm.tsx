"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A small "name + Add / Cancel" form for adding a task, stage or section in place.
 * Enter adds, Escape cancels; empty names are ignored.
 */
export function InlineAddForm({
  placeholder,
  onAdd,
  onCancel,
  layout = "column",
  className,
}: {
  placeholder: string;
  onAdd: (title: string) => void;
  onCancel: () => void;
  /** column: buttons under the input; row: buttons beside it. */
  layout?: "column" | "row";
  className?: string;
}) {
  const [title, setTitle] = useState("");

  function submit() {
    const value = title.trim();
    if (!value) return;
    onAdd(value);
    setTitle("");
  }

  return (
    <div className={cn("flex gap-2", layout === "column" ? "flex-col" : "items-center", className)}>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
        placeholder={placeholder}
        className="rounded border border-input bg-background px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={submit}
          className="rounded bg-primary px-3 py-1 text-xs text-primary-foreground hover:bg-primary/90"
        >
          Add
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
