import { useRef } from "react";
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
  // Saves go out one at a time, each carrying the version it builds on (baseUpdatedAt), so the
  // server can refuse a save that would overwrite someone else's changes. Chaining also keeps
  // our own autosaves from racing each other.
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  return useMutation({
    mutationFn: (data: { name?: string; data?: Partial<TLEditorSnapshot> }) => {
      const run = chain.current
        .catch(() => undefined)
        .then(async () => {
          const base = qc.getQueryData<DrawingDetail>(["drawing", id])?.updatedAt;
          const saved = await updateDrawing(id, data.data && base ? { ...data, baseUpdatedAt: base } : data);
          // Patch only the cheap fields. Re-fetching the whole board after EVERY autosave would
          // re-download megabytes for nothing: the editor already holds the newest content.
          qc.setQueryData<DrawingDetail>(["drawing", id], (old) =>
            old ? { ...old, name: saved.name, updatedAt: saved.updatedAt } : old
          );
          return saved;
        });
      chain.current = run;
      return run;
    },
    onSuccess: () => {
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
