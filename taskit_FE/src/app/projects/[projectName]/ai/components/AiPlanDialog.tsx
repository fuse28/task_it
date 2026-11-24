"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { priorityMeta } from "../../tasks/taskMeta";
import { useApplyPlan, usePlanTasks } from "../hooks/useAi";
import type { TaskPlan } from "../service/ai.service";

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string") return message;
    if (error.code === "ECONNABORTED") return "The AI took too long. Please try again.";
  }
  return fallback;
}

export function AiPlanDialog({ projectId }: { projectId: number }) {
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState("");
  const [plan, setPlan] = useState<TaskPlan | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const planMutation = usePlanTasks(projectId);
  const applyMutation = useApplyPlan(projectId);

  function reset() {
    setPlan(null);
    setSelected(new Set());
    planMutation.reset();
  }

  function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!goal.trim()) return;
    planMutation.mutate(goal.trim(), {
      onSuccess: (result) => {
        setPlan(result);
        setSelected(new Set(result.tasks.map((_, i) => i)));
      },
      onError: (error) => toast.error(errorMessage(error, "Could not generate a plan")),
    });
  }

  function toggle(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function apply() {
    if (!plan) return;
    const tasks = plan.tasks.filter((_, i) => selected.has(i));
    applyMutation.mutate(tasks, {
      onSuccess: (result) => {
        toast.success(`Added ${result.created.length} task${result.created.length === 1 ? "" : "s"}`);
        setOpen(false);
        setGoal("");
        reset();
      },
      onError: (error) => toast.error(errorMessage(error, "Failed to add tasks")),
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <SparklesIcon className="size-4" />
          AI plan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Plan tasks with AI</DialogTitle>
          <DialogDescription>
            Describe a goal. AI proposes tasks for your board. Nothing is added until you approve.
          </DialogDescription>
        </DialogHeader>

        {!plan ? (
          <form onSubmit={generate} className="space-y-3">
            <Textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="e.g. Build a login page with email and Google sign-in"
            />
            <Button type="submit" disabled={planMutation.isPending || !goal.trim()}>
              {planMutation.isPending ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" /> Thinking…
                </>
              ) : (
                <>
                  <SparklesIcon className="size-4" /> Generate plan
                </>
              )}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{plan.summary}</p>
            <ul className="space-y-2">
              {plan.tasks.map((task, index) => {
                const priority = priorityMeta(task.priority);
                return (
                  <li key={index}>
                    <label
                      className={cn(
                        "flex cursor-pointer gap-3 rounded-lg border border-border p-3",
                        selected.has(index) ? "bg-accent/40" : "opacity-60"
                      )}
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={selected.has(index)}
                        onChange={() => toggle(index)}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-medium text-foreground">{task.title}</p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground">{task.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            {task.sectionTitle} / {task.stageTitle}
                          </span>
                          {priority.id !== "none" && (
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[10px] font-medium",
                                priority.className
                              )}
                            >
                              {priority.label}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="flex justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={reset}>
                Start over
              </Button>
              <Button
                size="sm"
                onClick={apply}
                disabled={selected.size === 0 || applyMutation.isPending}
              >
                {applyMutation.isPending
                  ? "Adding…"
                  : `Add ${selected.size} task${selected.size === 1 ? "" : "s"} to board`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
