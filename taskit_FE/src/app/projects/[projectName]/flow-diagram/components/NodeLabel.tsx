"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FlowShape } from "./flowConfig";

/**
 * The part of each shape that can hold text, as insets (top right bottom left) in percent of the
 * node. A diamond or star has far less usable room than a rectangle, so its text box is smaller
 * and the font fits down to match.
 */
const TEXT_INSETS: Record<FlowShape, string> = {
  rectangle: "8% 6% 8% 6%",
  rounded: "8% 6% 8% 6%",
  note: "10% 8% 10% 8%",
  terminator: "8% 13% 8% 13%",
  ellipse: "15% 14% 15% 14%",
  diamond: "26% 24% 26% 24%",
  triangle: "40% 24% 8% 24%",
  pentagon: "22% 18% 12% 18%",
  hexagon: "10% 17% 10% 17%",
  star: "33% 28% 24% 28%",
  parallelogram: "8% 17% 8% 17%",
  custom: "18% 18% 18% 18%",
};

const MIN_FONT = 9;
const MAX_FONT = 40;
/**
 * Preferred size relative to the text box: text scales WITH the shape (resize a shape and its text
 * grows or shrinks proportionally) but never fills it edge to edge. It only goes below this when the
 * wrapped text would otherwise overflow.
 */
const HEIGHT_RATIO = 0.3;
const WIDTH_RATIO = 0.3;

/**
 * Editable shape label that always fits its shape.
 *  - Scales with the shape: preferred size is a fraction of the text box, so bigger shape = bigger text.
 *  - Shrinks (down to 9px) only when the wrapped text would not fit.
 *  - Re-fits when the text changes, when the shape is resized, and when editing starts/stops.
 *  - Double-click to edit; Enter saves, Shift+Enter adds a line, Esc cancels.
 */
export function NodeLabel({
  value,
  shape,
  tone,
  editSignal,
  onSave,
}: {
  value: string;
  shape: FlowShape;
  tone: string;
  /** Changing this number opens the editor (used by the "Edit text" button). */
  editSignal?: number;
  onSave: (next: string) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [fontPx, setFontPx] = useState(14);
  // Words stay whole. Breaking inside a word is a last resort, used only when even the smallest font cannot fit one.
  const [breakWords, setBreakWords] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  const lastSignal = useRef(editSignal);
  useEffect(() => {
    if (editSignal !== undefined && editSignal !== lastSignal.current) {
      lastSignal.current = editSignal;
      setEditing(true);
    }
  }, [editSignal]);

  const fit = useCallback(() => {
    const box = boxRef.current;
    const probe = textRef.current;
    if (!box || !probe) return;
    const maxW = box.clientWidth;
    const maxH = box.clientHeight;
    if (maxW < 8 || maxH < 8) return;

    // Binary search the biggest size whose wrapped text still fits inside the box.
    // Measured WITHOUT mid-word breaks, so a word that is too wide forces a smaller font instead.
    probe.style.overflowWrap = "normal";
    let lo = MIN_FONT;
    let hi = Math.max(MIN_FONT, Math.min(MAX_FONT, maxH * HEIGHT_RATIO, maxW * WIDTH_RATIO));
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      probe.style.fontSize = `${mid}px`;
      if (probe.scrollHeight <= maxH + 0.5 && probe.scrollWidth <= maxW + 0.5) lo = mid;
      else hi = mid;
    }
    probe.style.fontSize = `${lo}px`;
    // Even the minimum size is too wide for some word: allow breaking inside words, as a last resort.
    const needsBreak = lo <= MIN_FONT && probe.scrollWidth > maxW + 0.5;
    setBreakWords(needsBreak);
    setFontPx((prev) => (Math.abs(prev - lo) < 0.25 ? prev : lo));
  }, []);

  // Re-fit whenever what is drawn changes.
  useLayoutEffect(() => {
    fit();
  }, [fit, draft, value, shape, editing]);

  // Re-fit when the SHAPE is resized (the box size follows the node).
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer.observe(box);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [fit]);

  function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next && next !== value) onSave(next);
    else setDraft(value);
  }

  const shown = editing ? draft : value;
  const typography: React.CSSProperties = {
    fontSize: `${fontPx}px`,
    lineHeight: 1.15,
    overflowWrap: breakWords ? "anywhere" : "normal",
    wordBreak: "normal",
    whiteSpace: "pre-wrap", // keep line breaks typed with Shift+Enter
  };

  return (
    <div
      ref={boxRef}
      className="pointer-events-none absolute flex items-center justify-center"
      style={{ inset: TEXT_INSETS[shape] ?? TEXT_INSETS.rounded }}
    >
      {editing ? (
        <textarea
          autoFocus
          value={draft}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          // nodrag/nopan/nowheel: typing and selecting text must not move the canvas.
          className={`nodrag nopan nowheel pointer-events-auto h-full w-full resize-none overflow-hidden border-none bg-transparent p-0 text-center font-medium outline-none ${tone}`}
          style={typography}
          aria-label="Shape text"
        />
      ) : (
        <div
          onDoubleClick={() => setEditing(true)}
          title="Double-click to edit"
          className={`pointer-events-auto w-full cursor-default text-center font-medium select-none ${tone} ${
            value ? "" : "opacity-50"
          }`}
          style={typography}
        >
          {value || "Text"}
        </div>
      )}
      {/* Invisible twin used only to measure; it never changes the layout. */}
      <div
        ref={textRef}
        aria-hidden
        className="pointer-events-none invisible absolute top-0 left-0 w-full text-center font-medium"
        style={{ ...typography, fontSize: undefined, overflowWrap: undefined }}
      >
        {shown || "Text"}
      </div>
    </div>
  );
}
