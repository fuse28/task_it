"use client";

import { CopyIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  COLORS,
  PATH_TYPES,
  type EdgePathType,
  type FlowShape,
  type Point,
} from "./flowConfig";
import { ShapePicker } from "./ShapePicker";

export type ArrowMode = "none" | "end" | "both";

const ARROW_MODES: { id: ArrowMode; label: string }[] = [
  { id: "end", label: "A → B" },
  { id: "both", label: "A ↔ B" },
  { id: "none", label: "A — B" },
];

function ColorPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (color: string | null) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          title={c.id}
          onClick={() => onChange(c.value)}
          className={cn(
            "size-5 rounded-full border-2 transition-transform hover:scale-110",
            (value ?? null) === c.value ? "border-primary" : "border-border"
          )}
          style={{ background: c.value ?? "var(--card)" }}
        />
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-14 shrink-0 text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <Button
          key={o.id}
          type="button"
          size="sm"
          variant={value === o.id ? "default" : "outline"}
          className="h-7 px-2 text-xs"
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

export function NodeInspector({
  shape,
  color,
  customShapes,
  onShape,
  onCustomShape,
  onNewCustom,
  onEditCustom,
  onColor,
  onDuplicate,
  onDelete,
}: {
  shape: FlowShape;
  color: string | null;
  customShapes: Point[][];
  onShape: (s: FlowShape) => void;
  onCustomShape: (points: Point[]) => void;
  onNewCustom: () => void;
  onEditCustom: () => void;
  onColor: (c: string | null) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex w-[216px] flex-col gap-2.5 rounded-lg border border-border bg-card p-3 shadow-md">
      <p className="text-xs font-semibold text-foreground">Shape</p>
      <ShapePicker
        value={shape}
        customShapes={customShapes}
        onPick={onShape}
        onPickCustom={onCustomShape}
        onNewCustom={onNewCustom}
      />
      {shape === "custom" && (
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onEditCustom}>
          Edit outline
        </Button>
      )}
      <Row label="Color">
        <ColorPicker value={color} onChange={onColor} />
      </Row>
      <div className="flex gap-2 pt-1">
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onDuplicate}>
          <CopyIcon className="size-3.5" /> Duplicate
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onDelete}>
          <Trash2Icon className="size-3.5 text-destructive" /> Delete
        </Button>
      </div>
    </div>
  );
}

export function EdgeInspector({
  pathType,
  arrow,
  dashed,
  animated,
  color,
  onPathType,
  onArrow,
  onDashed,
  onAnimated,
  onColor,
  onDelete,
}: {
  pathType: EdgePathType;
  arrow: ArrowMode;
  dashed: boolean;
  animated: boolean;
  color: string | null;
  onPathType: (p: EdgePathType) => void;
  onArrow: (a: ArrowMode) => void;
  onDashed: (d: boolean) => void;
  onAnimated: (a: boolean) => void;
  onColor: (c: string | null) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3 shadow-md">
      <p className="text-xs font-semibold text-foreground">Connector</p>
      <Row label="Line">
        <Segmented options={PATH_TYPES} value={pathType} onChange={onPathType} />
      </Row>
      <Row label="Arrow">
        <Segmented options={ARROW_MODES} value={arrow} onChange={onArrow} />
      </Row>
      <Row label="Style">
        <div className="flex gap-1">
          <Button
            size="sm"
            variant={dashed ? "default" : "outline"}
            className="h-7 px-2 text-xs"
            onClick={() => onDashed(!dashed)}
          >
            Dashed
          </Button>
          <Button
            size="sm"
            variant={animated ? "default" : "outline"}
            className="h-7 px-2 text-xs"
            onClick={() => onAnimated(!animated)}
          >
            Animated
          </Button>
        </div>
      </Row>
      <Row label="Color">
        <ColorPicker value={color} onChange={onColor} />
      </Row>
      <p className="text-[11px] text-muted-foreground">
        Drag an end of the line to reconnect it. Click the label to rename.
      </p>
      <div className="pt-1">
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onDelete}>
          <Trash2Icon className="size-3.5 text-destructive" /> Delete
        </Button>
      </div>
    </div>
  );
}
