import { Spinner } from "@/components/ui/spinner";

/** Covers a card with a spinner and "Opening …" while its page loads. */
export function OpeningOverlay({ name }: { name: string }) {
  return (
    <div
      role="status"
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-background/70 px-4 text-center text-sm font-medium text-foreground backdrop-blur-[2px] animate-in fade-in"
    >
      <Spinner className="size-6 text-primary" />
      <span className="max-w-full truncate">Opening {name}…</span>
    </div>
  );
}

/** Card classes for each state: highlight the clicked card, fade and lock the others. */
export const openingCardClass = (state: "opening" | "waiting" | null) =>
  state === "opening" ? "ring-2 ring-primary/60" : state === "waiting" ? "pointer-events-none opacity-60" : "";
