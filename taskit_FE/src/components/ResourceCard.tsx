"use client";

import { ArrowUpRightIcon, Trash2Icon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { gradientFor } from "@/lib/visual";
import { cn } from "@/lib/utils";
import { OpeningOverlay, openingCardClass } from "@/components/OpeningOverlay";

/** Little drawn previews so a card says what it holds before you open it. */
function FlowPreview() {
  return (
    <svg viewBox="0 0 200 90" className="h-full w-full" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="12" y="34" width="44" height="22" rx="6" className="fill-white/25" />
      <rect x="78" y="10" width="44" height="22" rx="6" className="fill-white/25" />
      <rect x="78" y="58" width="44" height="22" rx="6" className="fill-white/25" />
      <rect x="146" y="34" width="44" height="22" rx="6" className="fill-white/25" />
      <path d="M56 45 C 66 45, 66 21, 78 21" />
      <path d="M56 45 C 66 45, 66 69, 78 69" />
      <path d="M122 21 C 134 21, 134 45, 146 45" />
      <path d="M122 69 C 134 69, 134 45, 146 45" />
    </svg>
  );
}

function BoardPreview() {
  return (
    <svg viewBox="0 0 200 90" className="h-full w-full" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 64 C 34 18, 52 18, 62 52 S 92 78, 104 36 S 138 8, 150 44 S 176 70, 184 30" />
      <circle cx="150" cy="44" r="14" className="fill-white/20" />
      <rect x="22" y="14" width="28" height="18" rx="4" className="fill-white/20" />
    </svg>
  );
}

export function ResourceCard({
  title,
  subtitle,
  kind,
  onOpen,
  onPrefetch,
  onDelete,
  openState = null,
  index = 0,
}: {
  title: string;
  subtitle: string;
  kind: "flow" | "board";
  onOpen: () => void;
  onPrefetch?: () => void;
  onDelete?: () => void;
  /** From useOpenWithFeedback: shows "Opening…" on this card, or fades it while another opens. */
  openState?: "opening" | "waiting" | null;
  index?: number;
}) {
  return (
    <Card
      aria-busy={openState === "opening"}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className={cn(
        "animate-fade-up group relative gap-0 overflow-hidden py-0 transition-all duration-200 hover:-translate-y-1 hover:shadow-lift",
        openingCardClass(openState)
      )}
    >
      {openState === "opening" && <OpeningOverlay name={title} />}
      <div className="relative h-28 text-white/80" style={{ backgroundImage: gradientFor(title) }}>
        <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [--foreground:white]" />
        <div className="absolute inset-0 p-5">{kind === "flow" ? <FlowPreview /> : <BoardPreview />}</div>
        {onDelete && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${title}`}
            onClick={onDelete}
            className="absolute top-2.5 right-2.5 z-10 text-white/80 opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/25 hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
          >
            <Trash2Icon className="size-4" />
          </Button>
        )}
      </div>

      <div className="space-y-0.5 px-5 py-4">
        {/* Stretched link: the whole card opens the item, the delete button sits above it. */}
        <button
          type="button"
          onClick={onOpen}
          onMouseEnter={onPrefetch}
          className="flex w-full items-center justify-between gap-2 text-left text-[15px] font-semibold tracking-tight text-foreground outline-none after:absolute after:inset-0 after:z-0 focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          <span className="truncate">{title}</span>
          <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
        </button>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </Card>
  );
}
