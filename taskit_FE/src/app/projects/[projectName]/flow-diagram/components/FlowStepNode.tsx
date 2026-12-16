"use client";

import { memo } from "react";
import {
  Handle,
  NodeResizer,
  Position,
  useReactFlow,
  type NodeProps,
} from "@xyflow/react";
import { NodeLabel } from "./NodeLabel";
import {
  SHAPE_POLYGONS,
  pointsToString,
  type FlowShape,
  type Point,
} from "./flowConfig";

export interface FlowStepNodeData {
  label: string;
  shape?: FlowShape;
  points?: Point[];
  color?: string | null;
  /** Runtime-only: bumped to ask the label to start editing. Never saved. */
  editSignal?: number;
  [key: string]: unknown;
}

const HANDLE_POSITIONS = [
  Position.Top,
  Position.Right,
  Position.Bottom,
  Position.Left,
] as const;


function FlowStepNode({ id, data, selected }: NodeProps) {
  const { updateNodeData } = useReactFlow();
  const nodeData = data as FlowStepNodeData;
  const shape: FlowShape = nodeData.shape ?? "rounded";
  const color = nodeData.color ?? null;

  const stroke = selected ? "var(--primary)" : (color ?? "var(--border)");
  const fill = shape === "note" ? "#fde68a" : color ? `${color}26` : "var(--card)";
  const isNote = shape === "note";
  const polygon =
    shape === "custom" && nodeData.points?.length
      ? pointsToString(nodeData.points)
      : (SHAPE_POLYGONS[shape] ?? null);

  const radius =
    shape === "rectangle" || isNote
      ? "6px"
      : shape === "terminator"
        ? "9999px"
        : shape === "ellipse"
          ? "50%"
          : "12px";

  return (
    <div className="relative h-full w-full min-h-[48px] min-w-[96px]">
      <NodeResizer
        isVisible={selected}
        minWidth={96}
        minHeight={48}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-primary !bg-background pointer-coarse:!size-4"
      />

      {polygon ? (
        <svg
          className="absolute inset-0 h-full w-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <polygon
            points={polygon}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            style={{ fill, stroke }}
          />
        </svg>
      ) : (
        <div
          className="absolute inset-0 border-2 shadow-sm"
          style={{
            background: fill,
            borderColor: stroke,
            borderRadius: radius,
          }}
        />
      )}

      {/* The label sizes itself to the shape. Double-click to edit; drag from anywhere on the shape. */}
      <NodeLabel
        value={nodeData.label}
        shape={shape}
        tone={isNote ? "text-neutral-900" : "text-foreground"}
        editSignal={nodeData.editSignal}
        onSave={(next) => updateNodeData(id, { label: next })}
      />

      {HANDLE_POSITIONS.map((position) => (
        <Handle
          key={position}
          id={position}
          type="source"
          position={position}
          className="!size-2.5 !border-2 !border-background !bg-primary pointer-coarse:!size-4"
        />
      ))}
    </div>
  );
}

export default memo(FlowStepNode);
