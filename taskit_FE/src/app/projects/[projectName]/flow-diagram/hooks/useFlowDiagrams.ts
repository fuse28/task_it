import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getFlowDiagrams,
  getFlowDiagram,
  createFlowDiagram,
  updateFlowDiagram,
  deleteFlowDiagram,
  type FlowDiagramData,
  type FlowDiagramDetail,
} from "../service/flowDiagram.service";

export function useFlowDiagrams(projectId: number) {
  return useQuery({
    queryKey: ["flow-diagrams", projectId],
    queryFn: () => getFlowDiagrams(projectId),
    enabled: !!projectId,
  });
}

export function useFlowDiagram(id: number | null) {
  return useQuery({
    queryKey: ["flow-diagram", id],
    queryFn: () => getFlowDiagram(id as number),
    enabled: !!id,
  });
}

export function useCreateFlowDiagram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, name }: { projectId: number; name: string }) =>
      createFlowDiagram(projectId, name),
    onSuccess: (diagram) => {
      qc.invalidateQueries({ queryKey: ["flow-diagrams", diagram.projectId] });
    },
  });
}

export function useUpdateFlowDiagram(id: number, projectId: number) {
  const qc = useQueryClient();
  // Saves go out one at a time, each carrying the version it builds on (baseUpdatedAt), so the
  // server can refuse a save that would overwrite someone else's changes. Chaining also keeps
  // our own autosaves from racing each other.
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  return useMutation({
    mutationFn: (data: { name?: string; data?: FlowDiagramData }) => {
      const run = chain.current
        .catch(() => undefined)
        .then(async () => {
          const base = qc.getQueryData<FlowDiagramDetail>(["flow-diagram", id])?.updatedAt;
          const saved = await updateFlowDiagram(id, data.data && base ? { ...data, baseUpdatedAt: base } : data);
          // Patch only the cheap fields. Re-fetching the whole board after EVERY autosave would
          // re-download megabytes for nothing: the editor already holds the newest content.
          qc.setQueryData<FlowDiagramDetail>(["flow-diagram", id], (old) =>
            old ? { ...old, name: saved.name, updatedAt: saved.updatedAt } : old
          );
          return saved;
        });
      chain.current = run;
      return run;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["flow-diagrams", projectId] });
    },
  });
}

export function useDeleteFlowDiagram(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteFlowDiagram(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["flow-diagrams", projectId] });
    },
  });
}
