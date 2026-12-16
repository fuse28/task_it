import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyPlan, planTasks, resumeChat, sendChat } from "../service/ai.service";

export function usePlanTasks(projectId: number) {
  return useMutation({ mutationFn: (goal: string) => planTasks(projectId, goal) });
}

export function useApplyPlan(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (tasks: Parameters<typeof applyPlan>[1]) => applyPlan(projectId, tasks),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sections", projectId] }),
  });
}

export function useChat(projectId: number) {
  return useMutation({
    mutationFn: ({ message, threadId }: { message: string; threadId?: string }) =>
      sendChat(projectId, message, threadId),
  });
}

export function useResumeChat(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, approvedIds }: { threadId: string; approvedIds: string[] }) =>
      resumeChat(projectId, threadId, approvedIds),
    // Approved changes may have touched the board, so refresh what depends on it.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["sections", projectId] });
      qc.invalidateQueries({ queryKey: ["task"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
