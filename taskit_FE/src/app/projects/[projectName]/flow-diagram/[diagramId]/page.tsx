"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ConnectionMode,
  ConnectionLineType,
  MarkerType,
  addEdge,
  reconnectEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
  type EdgeMarker,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import MainLayout from "@/components/MainLayout";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineEditableText } from "@/components/InlineEditableText";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  useFlowDiagram,
  useUpdateFlowDiagram,
  useDeleteFlowDiagram,
} from "../hooks/useFlowDiagrams";
import FlowStepNode, { type FlowStepNodeData } from "../components/FlowStepNode";
import FlowEdge from "../components/FlowEdge";
import {
  EdgeInspector,
  NodeInspector,
  type ArrowMode,
} from "../components/FlowInspector";
import {
  GRID_SIZE,
  SHAPES,
  type EdgePathType,
  type FlowEdgeData,
  type FlowShape,
  type Point,
} from "../components/flowConfig";
import { ShapePicker } from "../components/ShapePicker";
import { CustomShapeDialog, normalizePoints } from "../components/CustomShapeDialog";
import { ArrowLeftIcon, GridIcon, ShapesIcon, Trash2Icon, XIcon } from "lucide-react";
import { getStatus } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

const nodeTypes = { step: FlowStepNode };
const edgeTypes = { flow: FlowEdge };

const DEFAULT_ARROW_COLOR = "#94a3b8";

function arrowMarker(color?: string | null): EdgeMarker {
  return {
    type: MarkerType.ArrowClosed,
    width: 18,
    height: 18,
    color: color ?? DEFAULT_ARROW_COLOR,
  };
}

const CUSTOM_STORAGE_KEY = "flow-custom-shapes";

function customSize(aspect: number) {
  return { width: 160, height: Math.min(240, Math.max(56, Math.round(160 * aspect))) };
}

function shapeSize(shape: FlowShape) {
  const s = SHAPES.find((x) => x.id === shape) ?? SHAPES[0];
  return { width: s.width, height: s.height };
}

export default function FlowDiagramEditorPage() {
  const isAuthenticated = useRequireAuth();
  const themeMode = useThemeMode();
  const router = useRouter();
  const { projectName, diagramId } = useParams<{
    projectName: string;
    diagramId: string;
  }>();
  const id = Number(diagramId);

  const { data: diagram, isLoading, isError, error, refetch, isRefetching } = useFlowDiagram(id);
  const updateDiagram = useUpdateFlowDiagram(id, diagram?.projectId ?? 0);
  const conflict = useRef(false);
  const deleteDiagram = useDeleteFlowDiagram(diagram?.projectId ?? 0);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [snap, setSnap] = useState(true);
  // Phones get a different layout: the shape palette folds away, panels dock at the bottom, no minimap.
  const isSmall = useMediaQuery("(max-width: 639px)");
  const [paletteOpen, setPaletteOpen] = useState(true);
  useEffect(() => {
    setPaletteOpen(!isSmall);
  }, [isSmall]);
  const [customShapes, setCustomShapes] = useState<Point[][]>([]);
  const [customDialog, setCustomDialog] = useState<
    null | { mode: "new" } | { mode: "edit"; nodeId: string; points: Point[] }
  >(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
      if (raw) setCustomShapes(JSON.parse(raw));
    } catch {
      /* ignore unavailable storage */
    }
  }, []);
  const hydrated = useRef(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (diagram && !hydrated.current) {
      hydrated.current = true;
      const loadedNodes = (diagram.data?.nodes ?? []).map((n) => {
        const data = (n.data ?? {}) as FlowStepNodeData;
        const size =
          data.shape === "custom" && data.points?.length
            ? customSize(normalizePoints(data.points).aspect)
            : shapeSize(data.shape ?? "rounded");
        return {
          ...n,
          type: "step",
          width: n.width ?? size.width,
          height: n.height ?? size.height,
          data: {
            label: data.label,
            shape: data.shape,
            color: data.color,
            points: data.points,
          },
        } as Node;
      });
      const loadedEdges = (diagram.data?.edges ?? []).map((e) => {
        const data = (e.data ?? {}) as FlowEdgeData;
        return {
          ...e,
          type: "flow",
          markerEnd: e.markerEnd ?? arrowMarker(data.color),
          data: { pathType: "smoothstep", ...data },
        } as Edge;
      });
      setNodes(loadedNodes);
      setEdges(loadedEdges);
    }
  }, [diagram, setNodes, setEdges]);

  useEffect(() => {
    if (!hydrated.current) return;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      const serializableNodes = nodes.map((n) => {
        const d = n.data as FlowStepNodeData;
        return {
          id: n.id,
          type: n.type,
          position: n.position,
          width: n.width ?? n.measured?.width,
          height: n.height ?? n.measured?.height,
          data: { label: d.label, shape: d.shape, color: d.color, points: d.points },
        };
      });
      const serializableEdges = edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
        type: e.type,
        animated: e.animated,
        markerEnd: e.markerEnd,
        markerStart: e.markerStart,
        data: e.data,
      }));
      if (conflict.current) return;
      updateDiagram.mutate(
        { data: { nodes: serializableNodes as Node[], edges: serializableEdges as Edge[] } },
        {
          onError: (error) => {
            if (conflict.current) return;
            // Someone else saved meanwhile: stop autosaving so we never overwrite their work.
            if (getStatus(error) === 409) conflict.current = true;
            notifyError(error, "Failed to save changes");
          },
        }
      );
    }, 800);
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges]);

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            type: "flow",
            markerEnd: arrowMarker(),
            data: { pathType: "smoothstep" } satisfies FlowEdgeData,
          },
          eds
        )
      ),
    [setEdges]
  );

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) =>
      setEdges((eds) => reconnectEdge(oldEdge, newConnection, eds)),
    [setEdges]
  );

  function addShape(shape: FlowShape, custom?: { points: Point[]; aspect: number }) {
    const meta = custom
      ? { ...customSize(custom.aspect), label: "Custom" }
      : (SHAPES.find((s) => s.id === shape) ?? SHAPES[0]);
    const newId = `node-${Date.now()}`;
    setNodes((nds) => [
      ...nds.map((n) => (n.selected ? { ...n, selected: false } : n)),
      {
        id: newId,
        type: "step",
        selected: true,
        position: { x: 120 + Math.random() * 200, y: 120 + Math.random() * 200 },
        width: meta.width,
        height: meta.height,
        data: { label: meta.label, shape, points: custom?.points },
      },
    ]);
  }

  const selectedNode = useMemo(() => nodes.find((n) => n.selected), [nodes]);
  const selectedEdge = useMemo(
    () => (selectedNode ? undefined : edges.find((e) => e.selected)),
    [edges, selectedNode]
  );

  function patchNodeData(nodeId: string, patch: Partial<FlowStepNodeData>) {
    setNodes((nds) =>
      nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
  }

  function changeShape(nodeId: string, shape: FlowShape) {
    const size = shapeSize(shape);
    setNodes((nds) =>
      nds.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              width: size.width,
              height: size.height,
              data: { ...n.data, shape },
            }
          : n
      )
    );
  }

  function applyCustomToNode(nodeId: string, points: Point[], aspect: number) {
    const size = customSize(aspect);
    setNodes((nds) =>
      nds.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              width: size.width,
              height: size.height,
              data: { ...n.data, shape: "custom", points },
            }
          : n
      )
    );
  }

  function handleCustomSubmit(points: Point[], aspect: number, saveToLibrary: boolean) {
    if (saveToLibrary) {
      const next = [...customShapes, points];
      setCustomShapes(next);
      try {
        localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    }
    if (customDialog?.mode === "edit") {
      applyCustomToNode(customDialog.nodeId, points, aspect);
    } else {
      addShape("custom", { points, aspect });
    }
    setCustomDialog(null);
  }

  function duplicateNode(nodeId: string) {
    setNodes((nds) => {
      const src = nds.find((n) => n.id === nodeId);
      if (!src) return nds;
      return [
        ...nds.map((n) => (n.id === nodeId ? { ...n, selected: false } : n)),
        {
          ...src,
          id: `node-${Date.now()}`,
          selected: true,
          position: { x: src.position.x + 32, y: src.position.y + 32 },
        },
      ];
    });
  }

  function deleteNode(nodeId: string) {
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
  }

  function patchEdge(edgeId: string, fn: (e: Edge) => Edge) {
    setEdges((eds) => eds.map((e) => (e.id === edgeId ? fn(e) : e)));
  }

  function patchEdgeData(edgeId: string, patch: Partial<FlowEdgeData>) {
    patchEdge(edgeId, (e) => ({ ...e, data: { ...e.data, ...patch } }));
  }

  function setArrow(edge: Edge, mode: ArrowMode) {
    const color = (edge.data as FlowEdgeData | undefined)?.color;
    patchEdge(edge.id, (e) => ({
      ...e,
      markerEnd: mode === "none" ? undefined : arrowMarker(color),
      markerStart: mode === "both" ? arrowMarker(color) : undefined,
    }));
  }

  function setEdgeColor(edge: Edge, color: string | null) {
    patchEdge(edge.id, (e) => ({
      ...e,
      data: { ...e.data, color },
      markerEnd: e.markerEnd ? arrowMarker(color) : undefined,
      markerStart: e.markerStart ? arrowMarker(color) : undefined,
    }));
  }

  function handleDelete() {
    if (!window.confirm(`Delete "${diagram?.name ?? "this diagram"}"? This cannot be undone.`)) return;
    deleteDiagram.mutate(id, {
      onSuccess: () => router.push(`/projects/${projectName}/flow-diagram`),
      onError: (error) => notifyError(error, "Failed to delete diagram"),
    });
  }

  if (!isAuthenticated) return null;

  // Loading failed (missing, no access, offline...): say so, with a way out, instead of an endless skeleton.
  if (isError && !diagram) {
    return (
      <MainLayout>
        <ErrorState
          error={error}
          onRetry={() => refetch()}
          retrying={isRefetching}
          action={
            <Button variant="ghost" onClick={() => router.push(`/projects/${projectName}/flow-diagram`)}>
              <ArrowLeftIcon className="size-4" />
              Back
            </Button>
          }
        />
      </MainLayout>
    );
  }

  const edgeData = (selectedEdge?.data ?? {}) as FlowEdgeData;
  const nodeData = selectedNode?.data as FlowStepNodeData | undefined;

  return (
    <MainLayout>
      <div className="flex h-[75vh] min-h-[500px] flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/projects/${projectName}/flow-diagram`)}
            >
              <ArrowLeftIcon className="size-4" />
            </Button>
            {isLoading || !diagram ? (
              <Skeleton className="h-7 w-48" />
            ) : (
              <InlineEditableText
                value={diagram.name}
                onSave={(next) =>
                  updateDiagram.mutate({ name: next }, { onError: (error) => notifyError(error, "Failed to rename diagram") })
                }
                allowEmpty={false}
                className="truncate text-xl font-semibold text-foreground"
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={snap ? "secondary" : "outline"}
              size="sm"
              onClick={() => setSnap((s) => !s)}
              title="Snap to grid"
            >
              <GridIcon className="size-4" />
              Snap
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDelete}
              disabled={isLoading || deleteDiagram.isPending}
            >
              <Trash2Icon className="size-4 text-destructive" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden rounded-lg border border-border bg-card">
          {isLoading ? (
            <div className="flex h-full items-center justify-center">
              <Skeleton className="h-3/4 w-3/4 rounded-xl" />
            </div>
          ) : (
            <ReactFlow
              colorMode={themeMode}
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onReconnect={onReconnect}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              defaultEdgeOptions={{ type: "flow" }}
              connectionMode={ConnectionMode.Loose}
              connectionLineType={ConnectionLineType.SmoothStep}
              connectionRadius={28}
              snapToGrid={snap}
              snapGrid={[GRID_SIZE, GRID_SIZE]}
              deleteKeyCode={["Backspace", "Delete"]}
              multiSelectionKeyCode="Shift"
              fitView
            >
              <Background variant={BackgroundVariant.Dots} gap={GRID_SIZE} />
              <Controls position={isSmall ? "top-right" : "bottom-left"} />
              <MiniMap pannable zoomable className="!hidden sm:!block" />

              <Panel position="top-left">
                {paletteOpen ? (
                  <div className="flex w-[216px] max-w-[calc(100vw-4.5rem)] flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-md">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Add a shape
                      </p>
                      <button
                        type="button"
                        onClick={() => setPaletteOpen(false)}
                        aria-label="Hide shapes"
                        title="Hide shapes"
                        className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </div>
                    <ShapePicker
                      customShapes={customShapes}
                      onPick={(shape) => {
                        addShape(shape);
                        // On a phone, get the palette out of the way so the new shape is visible.
                        if (isSmall) setPaletteOpen(false);
                      }}
                      onPickCustom={(points) => {
                        addShape("custom", { points, aspect: normalizePoints(points).aspect });
                        if (isSmall) setPaletteOpen(false);
                      }}
                      onNewCustom={() => setCustomDialog({ mode: "new" })}
                    />
                    <p className="px-0.5 text-[11px] leading-snug text-muted-foreground">
                      {isSmall
                        ? "Select a shape, then use Edit text. Drag its corners to resize."
                        : "Double-click a shape to edit its text. Drag its corners to resize."}
                    </p>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-card shadow-md"
                    onClick={() => setPaletteOpen(true)}
                  >
                    <ShapesIcon className="size-4" />
                    Shapes
                  </Button>
                )}
              </Panel>

              {(selectedNode || selectedEdge) && (
                <Panel
                  position={isSmall ? "bottom-center" : "top-right"}
                  className={isSmall ? "w-[calc(100vw-4.5rem)] max-w-sm" : undefined}
                >
                  {selectedNode && nodeData && (
                    <NodeInspector
                      compact={isSmall}
                      shape={nodeData.shape ?? "rounded"}
                      color={nodeData.color ?? null}
                      customShapes={customShapes}
                      onShape={(s) => changeShape(selectedNode.id, s)}
                      onCustomShape={(pts) =>
                        applyCustomToNode(selectedNode.id, pts, normalizePoints(pts).aspect)
                      }
                      onNewCustom={() => setCustomDialog({ mode: "new" })}
                      onEditText={() => patchNodeData(selectedNode.id, { editSignal: Date.now() })}
                      onEditCustom={() =>
                        setCustomDialog({
                          mode: "edit",
                          nodeId: selectedNode.id,
                          points: nodeData.points ?? [],
                        })
                      }
                      onColor={(c) => patchNodeData(selectedNode.id, { color: c })}
                      onDuplicate={() => duplicateNode(selectedNode.id)}
                      onDelete={() => deleteNode(selectedNode.id)}
                    />
                  )}
                  {selectedEdge && (
                    <EdgeInspector
                      compact={isSmall}
                      pathType={(edgeData.pathType ?? "smoothstep") as EdgePathType}
                      arrow={
                        selectedEdge.markerEnd && selectedEdge.markerStart
                          ? "both"
                          : selectedEdge.markerEnd
                            ? "end"
                            : "none"
                      }
                      dashed={!!edgeData.dashed}
                      animated={!!selectedEdge.animated}
                      color={edgeData.color ?? null}
                      onPathType={(p) => patchEdgeData(selectedEdge.id, { pathType: p })}
                      onArrow={(a) => setArrow(selectedEdge, a)}
                      onDashed={(d) => patchEdgeData(selectedEdge.id, { dashed: d })}
                      onAnimated={(a) =>
                        patchEdge(selectedEdge.id, (e) => ({ ...e, animated: a }))
                      }
                      onColor={(c) => setEdgeColor(selectedEdge, c)}
                      onDelete={() =>
                        setEdges((eds) => eds.filter((e) => e.id !== selectedEdge.id))
                      }
                    />
                  )}
                </Panel>
              )}
            </ReactFlow>
          )}
        </div>
      </div>
      <CustomShapeDialog
        open={customDialog !== null}
        initialPoints={customDialog?.mode === "edit" ? customDialog.points : undefined}
        onClose={() => setCustomDialog(null)}
        onSubmit={handleCustomSubmit}
      />
    </MainLayout>
  );
}
