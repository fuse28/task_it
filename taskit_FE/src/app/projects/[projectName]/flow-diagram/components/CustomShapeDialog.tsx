"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { pointsToString, type Point } from "./flowConfig";

const SNAP = 5;
const snap = (n: number) => Math.min(100, Math.max(0, Math.round(n / SNAP) * SNAP));

/** Scale points so their bounding box fills the 0-100 box (keeps shape, drops dead margin). */
export function normalizePoints(points: Point[]): {
  points: Point[];
  aspect: number;
} {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(maxX - minX, 1);
  const h = Math.max(maxY - minY, 1);
  return {
    points: points.map(([x, y]) => [
      Math.round(1 + ((x - minX) / w) * 98),
      Math.round(1 + ((y - minY) / h) * 98),
    ]),
    aspect: h / w,
  };
}

export function CustomShapeDialog({
  open,
  initialPoints,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialPoints?: Point[];
  onClose: () => void;
  onSubmit: (points: Point[], aspect: number, saveToLibrary: boolean) => void;
}) {
  const [points, setPoints] = useState<Point[]>([]);
  const [save, setSave] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragIndex = useRef<number | null>(null);

  useEffect(() => {
    if (open) setPoints(initialPoints ?? []);
  }, [open, initialPoints]);

  function toLocal(e: React.PointerEvent): Point {
    const rect = svgRef.current!.getBoundingClientRect();
    return [
      snap(((e.clientX - rect.left) / rect.width) * 100),
      snap(((e.clientY - rect.top) / rect.height) * 100),
    ];
  }

  function onCanvasDown(e: React.PointerEvent<SVGSVGElement>) {
    if (dragIndex.current !== null) return;
    setPoints((p) => [...p, toLocal(e)]);
  }

  function onPointDown(e: React.PointerEvent, index: number) {
    e.stopPropagation();
    dragIndex.current = index;
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function onMove(e: React.PointerEvent) {
    const i = dragIndex.current;
    if (i === null) return;
    const next = toLocal(e);
    setPoints((p) => p.map((pt, idx) => (idx === i ? next : pt)));
  }

  function onUp(e: React.PointerEvent) {
    if (dragIndex.current === null) return;
    dragIndex.current = null;
    svgRef.current?.releasePointerCapture(e.pointerId);
  }

  function submit() {
    const { points: normalized, aspect } = normalizePoints(points);
    onSubmit(normalized, aspect, save);
  }

  const gridLines = Array.from({ length: 9 }, (_, i) => (i + 1) * 10);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Draw a custom shape</DialogTitle>
          <DialogDescription>
            Click to add corner points, drag a point to move it, double-click a point to remove
            it. The outline closes automatically.
          </DialogDescription>
        </DialogHeader>

        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          className="aspect-square w-full touch-none select-none rounded-md border border-border bg-background"
          onPointerDown={onCanvasDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
        >
          {gridLines.map((g) => (
            <g key={g} className="text-border">
              <line x1={g} y1="0" x2={g} y2="100" stroke="currentColor" strokeWidth="0.3" />
              <line x1="0" y1={g} x2="100" y2={g} stroke="currentColor" strokeWidth="0.3" />
            </g>
          ))}
          {points.length >= 2 && (
            <polygon
              points={pointsToString(points)}
              className="fill-primary/15 stroke-primary"
              strokeWidth="1"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          {points.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="2.4"
              className="cursor-grab fill-primary stroke-background"
              strokeWidth="0.8"
              onPointerDown={(e) => onPointDown(e, i)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setPoints((p) => p.filter((_, idx) => idx !== i));
              }}
            />
          ))}
        </svg>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={save}
            onChange={(e) => setSave(e.target.checked)}
          />
          Save to “My shapes” so I can reuse it
        </label>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!points.length}
              onClick={() => setPoints((p) => p.slice(0, -1))}
            >
              Undo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!points.length}
              onClick={() => setPoints([])}
            >
              Clear
            </Button>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" size="sm" disabled={points.length < 3} onClick={submit}>
              {initialPoints ? "Update shape" : "Add to diagram"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
