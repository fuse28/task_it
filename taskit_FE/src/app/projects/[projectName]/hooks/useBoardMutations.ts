import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createSection,
  createStage,
  createTask,
  deleteSection,
  deleteStage,
  deleteTask,
  moveSection,
  moveStage,
  updateStage,
} from "../tasks/service/task.service";

/** Every board structure edit (create, rename, delete, reorder). Each one refreshes the board data. */
export function useBoardMutations(projectId: number) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["sections", projectId] });

  const addSection = useMutation({
    mutationFn: (title: string) => createSection(projectId, title),
    onSuccess: refresh,
  });
  const addStage = useMutation({
    mutationFn: ({ sectionId, title }: { sectionId: number; title: string }) => createStage(sectionId, title),
    onSuccess: refresh,
  });
  const renameStage = useMutation({
    mutationFn: ({ stageId, title }: { stageId: number; title: string }) => updateStage(stageId, title),
    onSuccess: refresh,
  });
  const addTask = useMutation({
    mutationFn: ({ stageId, title }: { stageId: number; title: string }) => createTask(stageId, title),
    onSuccess: refresh,
  });

  const removeTask = useMutation({ mutationFn: deleteTask, onSuccess: refresh });
  const removeStage = useMutation({ mutationFn: deleteStage, onSuccess: refresh });
  const removeSection = useMutation({ mutationFn: deleteSection, onSuccess: refresh });

  type Sections = { id: number; stages: { id: number }[] }[];

  function arrayMove<T>(list: T[], from: number, to: number): T[] {
    const copy = [...list];
    const [item] = copy.splice(from, 1);
    copy.splice(Math.min(to, copy.length), 0, item);
    return copy;
  }

  // Reorder in the cache first so the column or tab does not jump back while saving.
  const reorderStage = useMutation({
    mutationFn: ({ stageId, position }: { stageId: number; position: number }) =>
      moveStage(stageId, position),
    onMutate: async ({ stageId, position }) => {
      await qc.cancelQueries({ queryKey: ["sections", projectId] });
      const previous = qc.getQueryData<Sections>(["sections", projectId]);
      qc.setQueryData<Sections>(["sections", projectId], (sections) =>
        sections?.map((section) => {
          const from = section.stages.findIndex((s) => s.id === stageId);
          return from < 0 ? section : { ...section, stages: arrayMove(section.stages, from, position) };
        })
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(["sections", projectId], ctx.previous),
    onSettled: refresh,
  });
  const reorderSection = useMutation({
    mutationFn: ({ sectionId, position }: { sectionId: number; position: number }) =>
      moveSection(sectionId, position),
    onMutate: async ({ sectionId, position }) => {
      await qc.cancelQueries({ queryKey: ["sections", projectId] });
      const previous = qc.getQueryData<Sections>(["sections", projectId]);
      qc.setQueryData<Sections>(["sections", projectId], (sections) => {
        if (!sections) return sections;
        const from = sections.findIndex((s) => s.id === sectionId);
        return from < 0 ? sections : arrayMove(sections, from, position);
      });
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(["sections", projectId], ctx.previous),
    onSettled: refresh,
  });

  return {
    addSection,
    addStage,
    renameStage,
    addTask,
    removeTask,
    removeStage,
    removeSection,
    reorderStage,
    reorderSection,
  };
}
