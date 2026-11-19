import { useMutation, useQueryClient } from "@tanstack/react-query";
import { moveTask } from "../tasks/service/task.service";
import type { TaskSummary } from "../tasks/types";

interface StageData {
  id: number;
  tasks: TaskSummary[];
  [key: string]: unknown;
}
interface SectionData {
  stages: StageData[];
  [key: string]: unknown;
}

export function useMoveTask(projectId: number) {
  const qc = useQueryClient();
  const key = ["sections", projectId];

  return useMutation({
    mutationFn: ({
      taskId,
      stageId,
      position,
    }: {
      taskId: number;
      stageId: number;
      position: number;
    }) => moveTask(taskId, stageId, position),

    // Update the cached board immediately so the card does not snap back while saving.
    onMutate: async ({ taskId, stageId, position }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<SectionData[]>(key);

      qc.setQueryData<SectionData[]>(key, (sections) => {
        if (!sections) return sections;
        let moved: TaskSummary | undefined;
        const without = sections.map((section) => ({
          ...section,
          stages: section.stages.map((stage) => {
            const found = stage.tasks.find((t) => t.id === taskId);
            if (found) moved = found;
            return { ...stage, tasks: stage.tasks.filter((t) => t.id !== taskId) };
          }),
        }));
        if (!moved) return sections;
        return without.map((section) => ({
          ...section,
          stages: section.stages.map((stage) => {
            if (stage.id !== stageId) return stage;
            const tasks = [...stage.tasks];
            tasks.splice(Math.min(position, tasks.length), 0, moved as TaskSummary);
            return { ...stage, tasks };
          }),
        }));
      });

      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
    },
  });
}
