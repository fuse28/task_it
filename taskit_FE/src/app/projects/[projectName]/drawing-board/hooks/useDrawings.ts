import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TLEditorSnapshot } from "@tldraw/editor";
import {
  getDrawings,
  getDrawing,
  createDrawing,
  updateDrawing,
  deleteDrawing,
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["drawing", id] });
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
