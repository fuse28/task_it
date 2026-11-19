"use client";

import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  useReactFlow,
  type EdgeProps,
} from "@xyflow/react";
import { InlineEditableText } from "@/components/InlineEditableText";
import type { FlowEdgeData } from "./flowConfig";

function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  markerStart,
  style,
  data,
  selected,
}: EdgeProps) {
  const { updateEdgeData } = useReactFlow();
  const edgeData = (data ?? {}) as FlowEdgeData;
  const pathType = edgeData.pathType ?? "smoothstep";

  const params = {
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  };

  const [path, labelX, labelY] =
    pathType === "straight"
      ? getStraightPath(params)
      : pathType === "bezier"
        ? getBezierPath(params)
        : getSmoothStepPath({
            ...params,
            borderRadius: pathType === "step" ? 0 : 10,
          });

  const stroke = selected ? "var(--primary)" : (edgeData.color ?? "var(--muted-foreground)");

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        markerStart={markerStart}
        interactionWidth={24}
        style={{
          ...style,
          stroke,
          strokeWidth: 2,
          strokeDasharray: edgeData.dashed ? "6 5" : undefined,
        }}
      />
      {(edgeData.label || selected) && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan absolute rounded border border-border bg-card px-1.5 py-0.5 text-xs text-foreground shadow-sm"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
          >
            <InlineEditableText
              value={edgeData.label ?? ""}
              placeholder="Add label"
              onSave={(next) => updateEdgeData(id, { label: next.trim() })}
              className="text-center text-xs"
            />
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export default memo(FlowEdge);
