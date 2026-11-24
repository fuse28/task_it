"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PRIORITIES, toDateInputValue } from "../taskMeta";
import { useBoardMutations } from "../../hooks/useBoardMutations";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import type { MultiValue } from "react-select";
import { Separator } from "@/components/ui/separator";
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

interface TaskDetailModalProps {
  taskId: number | null;
  projectId: number;
  team: TeamMember[];
  onOpenChange: (open: boolean) => void;
}

export function TaskDetailModal({ taskId, projectId, team, onOpenChange }: TaskDetailModalProps) {
  const { data: task, isLoading } = useTask(taskId);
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
      { onError: () => toast.error("Failed to update title") }
    );
  }

  function saveDescription(next: string) {
    updateTask.mutate(
      { description: next },
      { onError: () => toast.error("Failed to save description") }
    );
  }

  function handleAssigneesChange(next: MultiValue<MultiSelectOption>) {
    updateTask.mutate(
      { assigneeIds: next.map((option) => Number(option.value)) },
      { onError: () => toast.error("Failed to update assignees") }
    );
  }

  function saveDueDate(value: string) {
    updateTask.mutate(
      { dueDate: value ? new Date(value + "T00:00:00.000Z").toISOString() : null },
      { onError: () => toast.error("Failed to update due date") }
    );
  }

  function savePriority(value: string) {
    updateTask.mutate(
      { priority: value },
      { onError: () => toast.error("Failed to update priority") }
    );
  }

  function addLabel() {
    const next = labelDraft.trim();
    setLabelDraft("");
    const current = task?.labels ?? [];
    if (!next || current.includes(next)) return;
    updateTask.mutate(
      { labels: [...current, next] },
      { onError: () => toast.error("Failed to add label") }
    );
  }

  function removeLabel(label: string) {
    updateTask.mutate(
      { labels: (task?.labels ?? []).filter((l: string) => l !== label) },
      { onError: () => toast.error("Failed to remove label") }
    );
  }

  function handleDeleteTask() {
    if (!window.confirm("Delete this task? This cannot be undone.")) return;
    removeTask.mutate(taskId as number, {
      onSuccess: () => onOpenChange(false),
      onError: () => toast.error("Failed to delete task"),
    });
  }

  return (
    <Dialog open={!!taskId} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        {isLoading || !task ? (
          <div className="space-y-3">
            <DialogTitle className="sr-only">Loading task…</DialogTitle>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="sr-only">{task.title}</DialogTitle>
              <InlineEditableText
                value={task.title}
                onSave={saveTitle}
                allowEmpty={false}
                className="text-lg font-semibold text-foreground"
              />
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid gap-1.5">
                <Label>Assignees</Label>
                <MultiSelect
                  options={teamOptions}
                  value={assigneeValue}
                  onValueChange={handleAssigneesChange}
                  placeholder="Assign team members"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label>Priority</Label>
                  <Select value={task.priority ?? "none"} onValueChange={savePriority}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITIES.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Due date</Label>
                  <Input
                    type="date"
                    value={toDateInputValue(task.dueDate)}
                    onChange={(e) => saveDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>Labels</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(task.labels ?? []).map((label: string) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => removeLabel(label)}
                      title="Click to remove"
                      className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary hover:bg-destructive/15 hover:text-destructive"
                    >
                      {label} ×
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
                    className="h-7 w-32 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>Description</Label>
                <InlineEditableText
                  value={task.description ?? ""}
                  onSave={saveDescription}
                  placeholder="Add a description..."
                  as="textarea"
                  rows={2}
                  className="text-sm"
                />
              </div>

              <Separator />

              <div className="space-y-4">
                <Label>Comments</Label>
                <div className="space-y-4">
                  {task.comments.length === 0 && (
                    <p className="text-sm text-muted-foreground">No comments yet.</p>
                  )}
                  {task.comments.map((comment) => (
                    <CommentItem
                      key={comment.id}
                      comment={comment}
                      currentUserId={currentUser?.id}
                      team={team}
                      onEdit={(content, mentionedUserIds) =>
                        updateComment.mutate(
                          { commentId: comment.id, content, mentionedUserIds },
                          { onError: () => toast.error("Failed to update comment") }
                        )
                      }
                      onDelete={() =>
                        deleteComment.mutate(comment.id, {
                          onError: () => toast.error("Failed to delete comment"),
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
                      { onError: () => toast.error("Failed to post comment") }
                    )
                  }
                  isPending={createComment.isPending}
                />
              </div>

              <Separator />
              <Button
                variant="outline"
                size="sm"
                onClick={handleDeleteTask}
                disabled={removeTask.isPending}
              >
                <Trash2Icon className="size-4 text-destructive" />
                Delete task
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
