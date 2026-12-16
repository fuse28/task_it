"use client";

import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  pointerWithin,
  type CollisionDetection,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import TaskCard from "./TaskCard";
import { useBoardMutations } from "../../hooks/useBoardMutations";
import { useMoveTask } from "../../hooks/useMoveTask";
import { toast } from "sonner";
import { PlusIcon } from "lucide-react";
import SectionTabs from "./SectionTabs";
import StageColumn from "./StageColumn";
import { TaskDetailModal } from "./TaskDetailModal";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { LayoutGridIcon } from "lucide-react";
import { useCreateSection } from "../../hooks/useCreateSection";
import { useSections } from "../../hooks/useSection";
import { useCreateStage } from "../../hooks/useCreateStage";
import { useUpdateStage } from "../../hooks/useUpdateStage";
import { useCreateTask } from "../../hooks/useCreateTask";
import type { TeamMember, TaskSummary } from "../types";
import { notifyError } from "@/lib/notify";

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

const kindOf = (id: string | number) => String(id).split("-")[0];

/**
 * Which drop zone is the pointer over?
 * `closestCorners` (the library example) compares corner distances, which breaks when a
 * column is very tall: a column with many cards has far-away bottom corners, so the small
 * cards of the SOURCE column always look closer and you can never reach another stage.
 * Using the pointer position instead is reliable for any column height.
 */
const collisionDetection: CollisionDetection = (args) => {
  const kind = kindOf(args.active.id);
  // Stages only collide with stages, section tabs with section tabs; tasks with everything.
  const containers = args.droppableContainers.filter(
    (c) => kind === "task" || kindOf(c.id) === kind
  );
  const scoped = { ...args, droppableContainers: containers };

  if (kind === "task") {
    const hits = pointerWithin(scoped);
    if (hits.length > 0) return hits;
    // Pointer is in a gap: fall back to the nearest stage column.
    return closestCenter({
      ...scoped,
      droppableContainers: containers.filter((c) => kindOf(c.id) === "stage"),
    });
  }
  return closestCenter(scoped);
};

// One shared empty array. A fresh `[]` default on every render would change the effect
// dependencies below each time and cause an endless re-render loop when the request fails.
const NO_SECTIONS: Section[] = [];

export default function Board({ projectId, team }: { projectId: number; team: TeamMember[] }) {
  const { data, isLoading, isError, error, refetch, isRefetching } = useSections(projectId);
  const sections: Section[] = data ?? NO_SECTIONS;
  const createSection = useCreateSection(projectId);
  const createStage = useCreateStage(projectId);
  const updateStage = useUpdateStage(projectId);
  const createTask = useCreateTask(projectId);
  const moveTask = useMoveTask(projectId);
  const { removeStage, removeSection, reorderStage, reorderSection } =
    useBoardMutations(projectId);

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
    const stillExists = sections.some((s: Section) => s.id === activeSectionId);
    if (!stillExists && sections.length > 0) {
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

  const dragKind = (id: string | number) => String(id).split("-")[0];

  function handleDeleteStage(stageId: number) {
    const count = items[stageId]?.length ?? 0;
    const note = count > 0 ? ` and its ${count} task${count === 1 ? "" : "s"}` : "";
    if (!window.confirm(`Delete this stage${note}? This cannot be undone.`)) return;
    removeStage.mutate(stageId, { onError: (error) => notifyError(error, "Failed to delete stage") });
  }

  function handleDeleteSection(sectionId: number) {
    const section = sections.find((s: Section) => s.id === sectionId);
    const count = section?.stages.reduce((n: number, st: Stage) => n + st.tasks.length, 0) ?? 0;
    const note = count > 0 ? ` and all ${count} task${count === 1 ? "" : "s"} in it` : "";
    if (!window.confirm(`Delete section "${section?.title}"${note}? This cannot be undone.`)) return;
    removeSection.mutate(sectionId, { onError: (error) => notifyError(error, "Failed to delete section") });
  }

  function handleDragStart(e: DragStartEvent) {
    if (dragKind(e.active.id) !== "task") return;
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
    if (!over || dragKind(active.id) !== "task") return;
    if (String(over.id).startsWith("section-")) return;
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
    const kind = dragKind(active.id);

    if (kind === "stage" && over) {
      const from = Number(String(active.id).slice(6));
      const overStage = findStageOf(over.id);
      const stages = activeSection?.stages ?? [];
      const to = stages.findIndex((st) => st.id === overStage);
      if (to >= 0 && stages[to].id !== from) {
        reorderStage.mutate(
          { stageId: from, position: to },
          { onError: (error) => notifyError(error, "Failed to reorder stage") }
        );
      }
      return;
    }
    if (kind === "section") {
      if (over && String(over.id).startsWith("section-") && over.id !== active.id) {
        const from = Number(String(active.id).slice(8));
        const to = sections.findIndex((s: Section) => `section-${s.id}` === String(over.id));
        if (to >= 0) {
          reorderSection.mutate(
            { sectionId: from, position: to },
            { onError: (error) => notifyError(error, "Failed to reorder section") }
          );
        }
      }
      return;
    }

    const origin = dragOrigin.current;
    dragging.current = false;
    dragOrigin.current = null;
    setActiveTask(null);
    if (!origin) return;

    const taskId = taskIdOf(active.id);

    // Dropped on another section tab: move to the end of that section's first stage.
    if (over && String(over.id).startsWith("section-") && Number(String(over.id).slice(8)) !== activeSectionId) {
      const targetSection = sections.find(
        (s: Section) => s.id === Number(String(over.id).slice(8))
      );
      const targetStage = targetSection?.stages[0];
      if (!targetStage) {
        toast.error("Add a stage to that section first");
        setItems(itemsFromSection());
        return;
      }
      moveTask.mutate(
        { taskId, stageId: targetStage.id, position: targetStage.tasks.length },
        { onError: (error) => notifyError(error, "Failed to move task") }
      );
      toast.success(`Moved to ${targetSection.title}`);
      return;
    }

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
      { onError: (error) => notifyError(error, "Failed to move task") }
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
        { onError: (error) => notifyError(error, "Failed to create stage") }
      );
      setStageTitle("");
      setAddingStage(false);
    }
  }

  function handleAddTask(stageId: number, title: string) {
    createTask.mutate(
      { stageId, title },
      { onError: (error) => notifyError(error, "Failed to create task") }
    );
  }

  function handleRenameStage(stageId: number, title: string) {
    updateStage.mutate(
      { stageId, title },
      { onError: (error) => notifyError(error, "Failed to rename stage") }
    );
  }

  function handleAddSection(title: string) {
    createSection.mutate(title, {
      onError: (error) => notifyError(error, "Failed to create section"),
    });
  }

  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-72 w-72 shrink-0 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError && !data) {
    return <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
    <div className="flex flex-col gap-6">
      <SectionTabs
        sections={sections}
        activeSectionId={activeSectionId}
        onSelect={setActiveSectionId}
        onAdd={handleAddSection}
        onDelete={handleDeleteSection}
      />

      {sections.length === 0 && (
        <EmptyState
          icon={LayoutGridIcon}
          title="No sections yet"
          description="Add a section above to start building your board."
        />
      )}

      {activeSection && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          <SortableContext
            items={activeSection.stages.map((st) => `stage-${st.id}`)}
            strategy={horizontalListSortingStrategy}
          >
          {activeSection.stages.map((stage) => (
            <StageColumn
              key={stage.id}
              stage={{ ...stage, tasks: items[stage.id] ?? stage.tasks }}
              onAddTask={handleAddTask}
              onTaskClick={setSelectedTaskId}
              onRenameStage={handleRenameStage}
              onDeleteStage={handleDeleteStage}
            />
          ))}
          </SortableContext>

          {addingStage ? (
            <div className="flex w-72 shrink-0 flex-col gap-2 rounded-2xl border border-border/70 bg-muted/50 p-3">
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
              className="flex h-12 w-72 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            >
              <PlusIcon className="size-4" />
              Add stage
            </button>
          )}
        </div>
      )}

      <DragOverlay>
        {activeTask ? (
          <div className="rotate-2 cursor-grabbing">
            <TaskCard task={activeTask} onClick={() => {}} />
          </div>
        ) : null}
      </DragOverlay>

      <TaskDetailModal
        taskId={selectedTaskId}
        projectId={projectId}
        team={team}
        onOpenChange={(open) => !open && setSelectedTaskId(null)}
      />
    </div>
    </DndContext>
  );
}
