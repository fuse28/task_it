"use client";

import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import TaskCard from "./TaskCard";
import { useMoveTask } from "../../hooks/useMoveTask";
import { toast } from "sonner";
import { PlusIcon } from "lucide-react";
import SectionTabs from "./SectionTabs";
import StageColumn from "./StageColumn";
import { TaskDetailModal } from "./TaskDetailModal";
import { EmptyState } from "@/components/EmptyState";
import { LayoutGridIcon } from "lucide-react";
import { useCreateSection } from "../../hooks/useCreateSection";
import { useSections } from "../../hooks/useSection";
import { useCreateStage } from "../../hooks/useCreateStage";
import { useUpdateStage } from "../../hooks/useUpdateStage";
import { useCreateTask } from "../../hooks/useCreateTask";
import type { TeamMember, TaskSummary } from "../types";

interface Stage {
  id: number;
  title: string;
  tasks: TaskSummary[];
}

interface Section {
  id: number;
  title: string;
  stages: Stage[];
}

export default function Board({ projectId, team }: { projectId: number; team: TeamMember[] }) {
  const { data: sections = [], isLoading } = useSections(projectId);
  const createSection = useCreateSection(projectId);
  const createStage = useCreateStage(projectId);
  const updateStage = useUpdateStage(projectId);
  const createTask = useCreateTask(projectId);
  const moveTask = useMoveTask(projectId);

  const [activeSectionId, setActiveSectionId] = useState<number | null>(null);
  const [addingStage, setAddingStage] = useState(false);
  const [stageTitle, setStageTitle] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);

  // Local copy of tasks per stage so cards move live while dragging.
  const [items, setItems] = useState<Record<number, TaskSummary[]>>({});
  const [activeTask, setActiveTask] = useState<TaskSummary | null>(null);
  const dragging = useRef(false);
  const dragOrigin = useRef<{ stageId: number; index: number } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  useEffect(() => {
    if (!activeSectionId && sections.length > 0) {
      setActiveSectionId(sections[0].id);
    }
  }, [sections, activeSectionId]);

  const activeSection: Section | undefined = sections.find(
    (s: Section) => s.id === activeSectionId
  );

  function itemsFromSection(): Record<number, TaskSummary[]> {
    const section = sections.find((s: Section) => s.id === activeSectionId);
    const next: Record<number, TaskSummary[]> = {};
    section?.stages.forEach((st: Stage) => {
      next[st.id] = st.tasks;
    });
    return next;
  }

  useEffect(() => {
    if (dragging.current) return;
    setItems(itemsFromSection());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, activeSectionId]);

  const taskIdOf = (id: string | number) => Number(String(id).replace("task-", ""));

  function findStageOf(id: string | number): number | null {
    const sid = String(id);
    if (sid.startsWith("stage-")) return Number(sid.slice(6));
    const taskId = taskIdOf(sid);
    for (const [stageId, tasks] of Object.entries(items)) {
      if (tasks.some((t) => t.id === taskId)) return Number(stageId);
    }
    return null;
  }

  function handleDragStart(e: DragStartEvent) {
    dragging.current = true;
    const stageId = findStageOf(e.active.id);
    if (stageId === null) return;
    const taskId = taskIdOf(e.active.id);
    const index = items[stageId].findIndex((t) => t.id === taskId);
    dragOrigin.current = { stageId, index };
    setActiveTask(items[stageId][index] ?? null);
  }

  // Moving into a different stage happens live, while hovering.
  function handleDragOver(e: DragOverEvent) {
    const { active, over } = e;
    if (!over) return;
    const from = findStageOf(active.id);
    const to = findStageOf(over.id);
    if (from === null || to === null || from === to) return;

    setItems((prev) => {
      const taskId = taskIdOf(active.id);
      const moving = prev[from].find((t) => t.id === taskId);
      if (!moving) return prev;
      const target = prev[to].filter((t) => t.id !== taskId);
      const overIndex = String(over.id).startsWith("task-")
        ? target.findIndex((t) => `task-${t.id}` === String(over.id))
        : target.length;
      target.splice(overIndex < 0 ? target.length : overIndex, 0, moving);
      return {
        ...prev,
        [from]: prev[from].filter((t) => t.id !== taskId),
        [to]: target,
      };
    });
  }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    const origin = dragOrigin.current;
    dragging.current = false;
    dragOrigin.current = null;
    setActiveTask(null);
    if (!origin) return;

    const taskId = taskIdOf(active.id);
    const stageId = findStageOf(active.id);
    if (stageId === null) return;
    let list = items[stageId];
    let index = list.findIndex((t) => t.id === taskId);

    // Reordering inside one stage is applied on drop.
    if (over && String(over.id).startsWith("task-") && over.id !== active.id) {
      const overIndex = list.findIndex((t) => `task-${t.id}` === String(over.id));
      if (overIndex >= 0 && overIndex !== index) {
        const copy = [...list];
        const [moved] = copy.splice(index, 1);
        copy.splice(overIndex, 0, moved);
        list = copy;
        setItems((prev) => ({ ...prev, [stageId]: copy }));
        index = overIndex;
      }
    }

    if (origin.stageId === stageId && origin.index === index) return;
    moveTask.mutate(
      { taskId, stageId, position: index },
      { onError: () => toast.error("Failed to move task") }
    );
  }

  function handleDragCancel() {
    dragging.current = false;
    dragOrigin.current = null;
    setActiveTask(null);
    setItems(itemsFromSection());
  }

  function submitStage() {
    if (stageTitle.trim() && activeSectionId) {
      createStage.mutate(
        { sectionId: activeSectionId, title: stageTitle.trim() },
        { onError: () => toast.error("Failed to create stage") }
      );
      setStageTitle("");
      setAddingStage(false);
    }
  }

  function handleAddTask(stageId: number, title: string) {
    createTask.mutate(
      { stageId, title },
      { onError: () => toast.error("Failed to create task") }
    );
  }

  function handleRenameStage(stageId: number, title: string) {
    updateStage.mutate(
      { stageId, title },
      { onError: () => toast.error("Failed to rename stage") }
    );
  }

  function handleAddSection(title: string) {
    createSection.mutate(title, {
      onError: () => toast.error("Failed to create section"),
    });
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading board...</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionTabs
        sections={sections}
        activeSectionId={activeSectionId}
        onSelect={setActiveSectionId}
        onAdd={handleAddSection}
      />

      {sections.length === 0 && (
        <EmptyState
          icon={LayoutGridIcon}
          title="No sections yet"
          description="Add a section above to start building your board."
        />
      )}

      {activeSection && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {activeSection.stages.map((stage) => (
            <StageColumn
              key={stage.id}
              stage={{ ...stage, tasks: items[stage.id] ?? stage.tasks }}
              onAddTask={handleAddTask}
              onTaskClick={setSelectedTaskId}
              onRenameStage={handleRenameStage}
            />
          ))}

          {addingStage ? (
            <div className="flex w-64 shrink-0 flex-col gap-2 rounded-xl bg-muted p-3">
              <input
                autoFocus
                value={stageTitle}
                onChange={(e) => setStageTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitStage();
                  if (e.key === "Escape") { setAddingStage(false); setStageTitle(""); }
                }}
                placeholder="Stage name..."
                className="rounded border border-input bg-background px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring"
              />
              <div className="flex gap-2">
                <button
                  onClick={submitStage}
                  className="rounded bg-primary px-3 py-1 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  Add
                </button>
                <button
                  onClick={() => { setAddingStage(false); setStageTitle(""); }}
                  className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAddingStage(true)}
              className="flex h-12 w-64 shrink-0 items-center justify-center gap-1 rounded-xl bg-muted text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <PlusIcon className="size-4" />
              Add stage
            </button>
          )}
        </div>
        <DragOverlay>
          {activeTask ? (
            <div className="rotate-2 cursor-grabbing">
              <TaskCard task={activeTask} onClick={() => {}} />
            </div>
          ) : null}
        </DragOverlay>
        </DndContext>
      )}

      <TaskDetailModal
        taskId={selectedTaskId}
        projectId={projectId}
        team={team}
        onOpenChange={(open) => !open && setSelectedTaskId(null)}
      />
    </div>
  );
}
