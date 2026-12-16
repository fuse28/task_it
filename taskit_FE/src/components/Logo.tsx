import { cn } from "@/lib/utils";

/** The TaskIt mark: a gradient tile with stacked cards, plus the wordmark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-gradient shadow-soft ring-1 ring-inset ring-white/20",
        className
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-[55%] text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5 9.5 17 19 7.5" />
      </svg>
    </div>
  );
}

export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className={size === "lg" ? "size-11" : undefined} />
      <span
        className={cn(
          "font-semibold tracking-tight text-foreground",
          size === "lg" ? "text-2xl" : "text-[17px]"
        )}
      >
        TaskIt
      </span>
    </div>
  );
}
