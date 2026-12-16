"use client";

import { PencilRulerIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  SHAPES,
  SHAPE_POLYGONS,
  pointsToString,
  type FlowShape,
  type Point,
} from "./flowConfig";

export function ShapePreview({
  shape,
  points,
  className,
}: {
  shape: FlowShape;
  points?: Point[];
  className?: string;
}) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 5,
    strokeLinejoin: "round" as const,
  };
  const polygon =
    shape === "custom" && points?.length ? pointsToString(points) : SHAPE_POLYGONS[shape];

  return (
    <svg viewBox="0 0 100 100" className={cn("size-7", className)}>
      {polygon ? (
        <polygon points={polygon} {...common} />
      ) : shape === "ellipse" ? (
        <ellipse cx="50" cy="50" rx="46" ry="32" {...common} />
      ) : shape === "terminator" ? (
        <rect x="4" y="25" width="92" height="50" rx="25" {...common} />
      ) : shape === "rectangle" ? (
        <rect x="4" y="25" width="92" height="50" rx="3" {...common} />
      ) : shape === "note" ? (
        <rect x="8" y="14" width="84" height="72" rx="3" {...common} fill="#fde68a55" />
      ) : (
        <rect x="4" y="25" width="92" height="50" rx="12" {...common} />
      )}
    </svg>
  );
}

function Tile({
  title,
  onClick,
  active,
  children,
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        "flex size-10 items-center justify-center rounded-md border text-foreground transition-colors hover:bg-accent",
        active ? "border-primary bg-accent" : "border-border"
      )}
    >
      {children}
    </button>
  );
}

export function ShapePicker({
  value,
  customShapes,
  onPick,
  onPickCustom,
  onNewCustom,
  layout = "grid",
}: {
  /** "responsive" = one horizontal scrolling row on phones, grid from the sm breakpoint up. */
  layout?: "grid" | "responsive";
  value?: FlowShape;
  customShapes: Point[][];
  onPick: (shape: FlowShape) => void;
  onPickCustom: (points: Point[]) => void;
  onNewCustom: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className={
          layout === "responsive"
            ? "flex gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0 [&>*]:shrink-0"
            : "grid grid-cols-4 gap-1.5"
        }
      >
        {SHAPES.map((s) => (
          <Tile key={s.id} title={s.label} active={value === s.id} onClick={() => onPick(s.id)}>
            <ShapePreview shape={s.id} />
          </Tile>
        ))}
        <Tile title="Draw a custom shape" onClick={onNewCustom}>
          <PencilRulerIcon className="size-4" />
        </Tile>
      </div>
      {customShapes.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            My shapes
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {customShapes.map((pts, i) => (
              <Tile key={i} title="Custom shape" onClick={() => onPickCustom(pts)}>
                <ShapePreview shape="custom" points={pts} />
              </Tile>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
