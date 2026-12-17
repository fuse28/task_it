import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TLEditorSnapshot } from "@tldraw/editor";
import {
  getDrawings,
  getDrawing,
  createDrawing,
  updateDrawing,
  deleteDrawing,
  type DrawingDetail,
} from "../service/drawing.service";

export function useDrawings(projectId: number) {
  return useQuery({
    queryKey: ["drawings", projectId],
    queryFn: () => getDrawings(projectId),
    enabled: !!projectId,
  });
}

export function useDrawing(id: number | null) {
  return useQuery({
    queryKey: ["drawing", id],
    queryFn: () => getDrawing(id as number),
    enabled: !!id,
  });
}

export function useCreateDrawing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, name }: { projectId: number; name: string }) =>
      createDrawing(projectId, name),
    onSuccess: (drawing) => {
      qc.invalidateQueries({ queryKey: ["drawings", drawing.projectId] });
    },
  });
}

export function useUpdateDrawing(id: number, projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { name?: string; data?: Partial<TLEditorSnapshot> }) =>
      updateDrawing(id, data),
    onSuccess: (saved) => {
      // Patch only the cheap fields. Re-fetching the whole drawing after EVERY autosave would re-download
      // megabytes for nothing: the editor already holds the newest content.
      qc.setQueryData<DrawingDetail>(["drawing", id], (old) =>
        old ? { ...old, name: saved.name, updatedAt: saved.updatedAt } : old
      );
      qc.invalidateQueries({ queryKey: ["drawings", projectId] });
    },
  });
}

export function useDeleteDrawing(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteDrawing(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["drawings", projectId] });
    },
  });
}
