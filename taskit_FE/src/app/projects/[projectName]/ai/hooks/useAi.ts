import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyPlan, planTasks } from "../service/ai.service";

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
