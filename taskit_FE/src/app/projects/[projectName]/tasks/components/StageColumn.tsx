"use client";

import { useState } from "react";
import { GripVerticalIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { CSS } from "@dnd-kit/utilities";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import SortableTaskCard from "./SortableTaskCard";
import { InlineEditableText } from "@/components/InlineEditableText";
import type { TaskSummary } from "../types";

interface Stage {
  id: number;
  title: string;
  tasks: TaskSummary[];
}

interface Props {
  stage: Stage;
  onAddTask: (stageId: number, title: string) => void;
  onTaskClick: (taskId: number) => void;
  onRenameStage: (stageId: number, title: string) => void;
  onDeleteStage: (stageId: number) => void;
}

export default function StageColumn({ stage, onAddTask, onTaskClick, onRenameStage, onDeleteStage }: Props) {
  // Sortable = the column can be reordered (via the grip) and still accepts dropped tasks.
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isOver,
    isDragging,
    active,
  } = useSortable({ id: `stage-${stage.id}`, data: { type: "stage", stageId: stage.id } });
  const taskIsOver = isOver && active?.data.current?.type === "task";
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");

  function submit() {
    if (title.trim()) {
      onAddTask(stage.id, title.trim());
      setTitle("");
      setAdding(false);
    }
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group/stage flex w-72 shrink-0 flex-col gap-2.5 rounded-2xl border border-border/70 bg-muted/50 p-3 transition-all ${
        taskIsOver ? "border-primary/50 bg-primary/5 ring-2 ring-primary/25" : ""
      } ${isDragging ? "opacity-60 shadow-pop" : ""}`}
    >
      <div className="mb-0.5 flex items-center justify-between gap-1.5 px-0.5">
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label="Drag to reorder stage"
          className="shrink-0 cursor-grab touch-none rounded text-muted-foreground/60 transition-colors hover:text-foreground"
          {...attributes}
          {...listeners}
        >
          <GripVerticalIcon className="size-4" />
        </button>
        <InlineEditableText
          value={stage.title}
          onSave={(next) => onRenameStage(stage.id, next)}
          allowEmpty={false}
          className="text-[13px] font-semibold tracking-tight text-foreground"
        />
        <span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums ring-1 ring-inset ring-border">
          {stage.tasks.length}
        </span>
        <button
          type="button"
          aria-label="Delete stage"
          onClick={() => onDeleteStage(stage.id)}
          className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover/stage:opacity-100"
        >
          <Trash2Icon className="size-3.5" />
        </button>
      </div>

      <SortableContext
        items={stage.tasks.map((t) => `task-${t.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-10 flex-col gap-2">
          {stage.tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              stageId={stage.id}
              onClick={() => onTaskClick(task.id)}
            />
          ))}
        </div>
      </SortableContext>

      {adding ? (
        <div className="mt-1 flex flex-col gap-1">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
              if (e.key === "Escape") { setAdding(false); setTitle(""); }
            }}
            placeholder="Task name..."
            className="rounded border border-input bg-background px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring"
          />
          <div className="flex gap-2">
            <button
              onClick={submit}
              className="rounded bg-primary px-3 py-1 text-xs text-primary-foreground hover:bg-primary/90"
            >
              Add
            </button>
            <button
              onClick={() => { setAdding(false); setTitle(""); }}
              className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-0.5 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
        >
          <PlusIcon className="size-3.5" />
          Add task
        </button>
      )}
    </div>
  );
}
