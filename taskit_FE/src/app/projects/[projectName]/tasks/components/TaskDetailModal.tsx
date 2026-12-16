"use client";

import { useState } from "react";
import { Trash2Icon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PRIORITIES, PRIORITY_DOT, toDateInputValue } from "../taskMeta";
import { cn } from "@/lib/utils";
import { useBoardMutations } from "../../hooks/useBoardMutations";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ErrorState";
import { Label } from "@/components/ui/label";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import type { MultiValue } from "react-select";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineEditableText } from "@/components/InlineEditableText";
import { useTask } from "../../hooks/useTask";
import {
  useUpdateTask,
  useCreateComment,
  useUpdateComment,
  useDeleteComment,
} from "../../hooks/useTaskDetail";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { CommentComposer } from "./CommentComposer";
import { CommentItem } from "./CommentItem";
import type { TeamMember } from "../types";
import { notifyError } from "@/lib/notify";

interface TaskDetailModalProps {
  taskId: number | null;
  projectId: number;
  team: TeamMember[];
  onOpenChange: (open: boolean) => void;
}

export function TaskDetailModal({ taskId, projectId, team, onOpenChange }: TaskDetailModalProps) {
  const { data: task, isLoading, isError, error, refetch, isRefetching } = useTask(taskId);
  const { data: currentUser } = useCurrentUser();
  const updateTask = useUpdateTask(taskId ?? 0, projectId);
  const createComment = useCreateComment(taskId ?? 0);
  const updateComment = useUpdateComment(taskId ?? 0);
  const deleteComment = useDeleteComment(taskId ?? 0);
  const { removeTask } = useBoardMutations(projectId);
  const [labelDraft, setLabelDraft] = useState("");

  const teamOptions: MultiSelectOption[] = team.map((member) => ({
    value: String(member.id),
    label: member.name || member.email,
  }));
  const assigneeValue: MultiSelectOption[] = (task?.assignees ?? []).map((member: TeamMember) => ({
    value: String(member.id),
    label: member.name || member.email,
  }));

  function saveTitle(next: string) {
    updateTask.mutate(
      { title: next },
      { onError: (error) => notifyError(error, "Failed to update title") }
    );
  }

  function saveDescription(next: string) {
    updateTask.mutate(
      { description: next },
      { onError: (error) => notifyError(error, "Failed to save description") }
    );
  }

  function handleAssigneesChange(next: MultiValue<MultiSelectOption>) {
    updateTask.mutate(
      { assigneeIds: next.map((option) => Number(option.value)) },
      { onError: (error) => notifyError(error, "Failed to update assignees") }
    );
  }

  function saveDueDate(value: string) {
    updateTask.mutate(
      { dueDate: value ? new Date(value + "T00:00:00.000Z").toISOString() : null },
      { onError: (error) => notifyError(error, "Failed to update due date") }
    );
  }

  function savePriority(value: string) {
    updateTask.mutate(
      { priority: value },
      { onError: (error) => notifyError(error, "Failed to update priority") }
    );
  }

  function addLabel() {
    const next = labelDraft.trim();
    setLabelDraft("");
    const current = task?.labels ?? [];
    if (!next || current.includes(next)) return;
    updateTask.mutate(
      { labels: [...current, next] },
      { onError: (error) => notifyError(error, "Failed to add label") }
    );
  }

  function removeLabel(label: string) {
    updateTask.mutate(
      { labels: (task?.labels ?? []).filter((l: string) => l !== label) },
      { onError: (error) => notifyError(error, "Failed to remove label") }
    );
  }

  function handleDeleteTask() {
    if (!window.confirm("Delete this task? This cannot be undone.")) return;
    removeTask.mutate(taskId as number, {
      onSuccess: () => onOpenChange(false),
      onError: (error) => notifyError(error, "Failed to delete task"),
    });
  }

  return (
    <Dialog open={!!taskId} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-4xl">
        {isError && !task ? (
          <>
            <DialogTitle className="sr-only">Task unavailable</DialogTitle>
            <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} className="border-0 shadow-none" />
          </>
        ) : isLoading || !task ? (
          <div className="space-y-3">
            <DialogTitle className="sr-only">Loading task…</DialogTitle>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : (
          <div className="grid max-h-[90vh] md:grid-cols-[minmax(0,1fr)_300px]">
            {/* Main column: what the task is, and the discussion about it */}
            <div className="min-w-0 space-y-7 overflow-y-auto p-6 md:p-8">
              <DialogHeader className="gap-3 text-left">
                <span className="w-fit rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
                  TASK-{task.id}
                </span>
                <DialogTitle className="sr-only">{task.title}</DialogTitle>
                <InlineEditableText
                  value={task.title}
                  onSave={saveTitle}
                  allowEmpty={false}
                  className="text-2xl leading-tight font-semibold tracking-tight text-foreground"
                />
              </DialogHeader>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Description</h3>
                <InlineEditableText
                  value={task.description ?? ""}
                  onSave={saveDescription}
                  placeholder="Add a description…"
                  as="textarea"
                  rows={4}
                  className="text-[15px] leading-relaxed"
                />
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Discussion</h3>
                  {task.comments.length > 0 && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {task.comments.length}
                    </span>
                  )}
                </div>

                {task.comments.length === 0 && (
                  <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                    No comments yet. Start the conversation below.
                  </p>
                )}
                <div className="space-y-4">
                  {task.comments.map((comment) => (
                    <CommentItem
                      key={comment.id}
                      comment={comment}
                      currentUserId={currentUser?.id}
                      team={team}
                      onEdit={(content, mentionedUserIds) =>
                        updateComment.mutate(
                          { commentId: comment.id, content, mentionedUserIds },
                          { onError: (error) => notifyError(error, "Failed to update comment") }
                        )
                      }
                      onDelete={() =>
                        deleteComment.mutate(comment.id, {
                          onError: (error) => notifyError(error, "Failed to delete comment"),
                        })
                      }
                      isSaving={updateComment.isPending}
                      isDeleting={deleteComment.isPending}
                    />
                  ))}
                </div>

                <CommentComposer
                  team={team}
                  onSubmit={(content, mentionedUserIds) =>
                    createComment.mutate(
                      { content, mentionedUserIds },
                      { onError: (error) => notifyError(error, "Failed to post comment") }
                    )
                  }
                  isPending={createComment.isPending}
                />
              </section>
            </div>

            {/* Side panel: the task's properties */}
            <aside className="flex flex-col gap-5 overflow-y-auto border-t border-border bg-muted/40 p-6 md:border-t-0 md:border-l">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Details</h3>

              <div className="grid gap-1.5">
                <Label className="text-[13px] text-muted-foreground">Assignees</Label>
                <MultiSelect
                  options={teamOptions}
                  value={assigneeValue}
                  onValueChange={handleAssigneesChange}
                  placeholder="Assign people"
                />
              </div>

              <div className="grid gap-1.5">
                <Label className="text-[13px] text-muted-foreground">Priority</Label>
                <Select value={task.priority ?? "none"} onValueChange={savePriority}>
                  <SelectTrigger className="w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className={cn("size-2 rounded-full", PRIORITY_DOT[p.id])} />
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label className="text-[13px] text-muted-foreground">Due date</Label>
                <Input
                  type="date"
                  value={toDateInputValue(task.dueDate)}
                  onChange={(e) => saveDueDate(e.target.value)}
                />
              </div>

              <div className="grid gap-1.5">
                <Label className="text-[13px] text-muted-foreground">Labels</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(task.labels ?? []).map((label: string) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => removeLabel(label)}
                      title="Click to remove"
                      className="group inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-destructive/15 hover:text-destructive"
                    >
                      {label}
                      <XIcon className="size-3 opacity-50 group-hover:opacity-100" />
                    </button>
                  ))}
                  <Input
                    value={labelDraft}
                    onChange={(e) => setLabelDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addLabel();
                      }
                    }}
                    onBlur={addLabel}
                    maxLength={30}
                    placeholder="Add label…"
                    className="h-8 w-28 text-xs"
                  />
                </div>
              </div>

              <div className="mt-auto space-y-3 border-t border-border pt-4">
                {task.createdAt && (
                  <p className="text-xs text-muted-foreground">
                    Created {new Date(task.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                  </p>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={handleDeleteTask}
                  disabled={removeTask.isPending}
                >
                  <Trash2Icon className="size-4" />
                  Delete task
                </Button>
              </div>
            </aside>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
