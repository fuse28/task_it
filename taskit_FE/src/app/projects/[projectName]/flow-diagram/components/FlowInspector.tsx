"use client";

import { useState } from "react";
import { ChevronDownIcon, ChevronUpIcon, CopyIcon, Trash2Icon, TypeIcon } from "lucide-react";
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
    <div className="flex flex-wrap items-center gap-2">
      {COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          title={c.id}
          onClick={() => onChange(c.value)}
          className={cn(
            "size-6 rounded-full border-2 transition-transform hover:scale-110",
            (value ?? null) === c.value ? "border-primary" : "border-border"
          )}
          style={{ background: c.value ?? "var(--card)" }}
        />
      ))}
    </div>
  );
}

function ColorRow({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (color: string | null) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs text-muted-foreground">Color</span>
      <ColorPicker value={value} onChange={onChange} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="w-14 shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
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
  onEditText,
  onColor,
  onDuplicate,
  onDelete,
  compact = false,
}: {
  /** Phones: show a slim action bar first so the panel does not hide the shapes you are working on. */
  compact?: boolean;
  shape: FlowShape;
  color: string | null;
  customShapes: Point[][];
  onShape: (s: FlowShape) => void;
  onCustomShape: (points: Point[]) => void;
  onNewCustom: () => void;
  onEditCustom: () => void;
  onEditText: () => void;
  onColor: (c: string | null) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (compact && !expanded) {
    return (
      <div className="flex w-full items-center gap-1.5 rounded-lg border border-border bg-card p-2 shadow-md">
        <Button size="sm" variant="outline" className="h-9 flex-1 text-xs" onClick={onEditText}>
          <TypeIcon className="size-4" /> Edit text
        </Button>
        <Button size="icon" variant="outline" className="size-9" aria-label="Duplicate" title="Duplicate" onClick={onDuplicate}>
          <CopyIcon className="size-4" />
        </Button>
        <Button size="icon" variant="outline" className="size-9" aria-label="Delete" title="Delete" onClick={onDelete}>
          <Trash2Icon className="size-4 text-destructive" />
        </Button>
        <Button size="icon" variant="outline" className="size-9" aria-label="Shape and colour options" title="Shape and colour" onClick={() => setExpanded(true)}>
          <ChevronUpIcon className="size-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2.5 rounded-lg border border-border bg-card p-3 shadow-md sm:w-[216px]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-foreground">Shape</p>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onEditText}>
            <TypeIcon className="size-3.5" /> Edit text
          </Button>
          {compact && (
            <Button size="icon" variant="ghost" className="size-7" aria-label="Fewer options" title="Fewer options" onClick={() => setExpanded(false)}>
              <ChevronDownIcon className="size-4" />
            </Button>
          )}
        </div>
      </div>
      <ShapePicker
        layout="responsive"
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
      <ColorRow value={color} onChange={onColor} />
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
  compact = false,
}: {
  compact?: boolean;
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
  const [expanded, setExpanded] = useState(false);

  if (compact && !expanded) {
    return (
      <div className="flex w-full items-center gap-1.5 rounded-lg border border-border bg-card p-2 shadow-md">
        <Button size="sm" variant="outline" className="h-9 flex-1 text-xs" onClick={() => setExpanded(true)}>
          <ChevronUpIcon className="size-4" /> Line options
        </Button>
        <Button size="icon" variant="outline" className="size-9" aria-label="Delete" title="Delete" onClick={onDelete}>
          <Trash2Icon className="size-4 text-destructive" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2.5 rounded-lg border border-border bg-card p-3 shadow-md sm:w-auto">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-foreground">Connector</p>
        {compact && (
          <Button size="icon" variant="ghost" className="size-7" aria-label="Fewer options" title="Fewer options" onClick={() => setExpanded(false)}>
            <ChevronDownIcon className="size-4" />
          </Button>
        )}
      </div>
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
      <ColorRow value={color} onChange={onColor} />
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
