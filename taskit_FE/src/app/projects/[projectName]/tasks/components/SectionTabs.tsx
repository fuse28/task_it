"use client";

import { useState } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";

interface Section {
  id: number;
  title: string;
}

interface Props {
  sections: Section[];
  activeSectionId: number | null;
  onSelect: (id: number) => void;
  onAdd: (title: string) => void;
  onDelete: (id: number) => void;
}

function SectionTab({
  section,
  active,
  onSelect,
  onDelete,
}: {
  section: Section;
  active: boolean;
  onSelect: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  // Sortable: tabs can be reordered, and a dragged task can be dropped on a tab.
  const { setNodeRef, attributes, listeners, transform, transition, isOver, isDragging, active: dragged } =
    useSortable({ id: `section-${section.id}`, data: { type: "section" } });
  const taskIsOver = isOver && !active && dragged?.data.current?.type === "task";

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group/tab flex items-center rounded-lg transition-colors",
        active ? "bg-card shadow-soft" : "hover:bg-card/50",
        taskIsOver && "bg-primary/15 ring-2 ring-primary/50",
        isDragging && "opacity-60"
      )}
      {...attributes}
      {...listeners}
    >
      <button
        onClick={() => onSelect(section.id)}
        className={cn(
          "whitespace-nowrap px-3.5 py-1.5 text-sm transition-colors",
          active
            ? "font-semibold text-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {section.title}
      </button>
      <button
        type="button"
        aria-label={`Delete section ${section.title}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => onDelete(section.id)}
        className="-ml-1 mr-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover/tab:opacity-100"
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  );
}

export default function SectionTabs({
  sections,
  activeSectionId,
  onSelect,
  onAdd,
  onDelete,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");

  function submit() {
    if (title.trim()) {
      onAdd(title.trim());
      setTitle("");
      setAdding(false);
    }
  }

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      <div className="inline-flex items-center gap-1 rounded-xl bg-muted p-1">
      <SortableContext
        items={sections.map((s) => `section-${s.id}`)}
        strategy={horizontalListSortingStrategy}
      >
        {sections.map((section) => (
          <SectionTab
            key={section.id}
            section={section}
            active={activeSectionId === section.id}
            onSelect={onSelect}
            onDelete={onDelete}
          />
        ))}
      </SortableContext>
      </div>

      {adding ? (
        <div className="ml-2 flex items-center gap-2">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
              if (e.key === "Escape") { setAdding(false); setTitle(""); }
            }}
            placeholder="Section name..."
            className="rounded border border-input bg-background px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            onClick={submit}
            className="rounded bg-primary px-3 py-1 text-xs text-primary-foreground hover:bg-primary/90"
          >
            Add
          </button>
          <button
            onClick={() => { setAdding(false); setTitle(""); }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="ml-1 flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
        >
          <PlusIcon className="size-4" />
          Section
        </button>
      )}
    </div>
  );
}
