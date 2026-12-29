import { cn } from "@/lib/utils";
import { gradientFor, initialsOf } from "@/lib/visual";
import { displayName } from "@/lib/format";

interface Person {
  id: string | number;
  name?: string | null;
  email: string;
}

/** Overlapping avatars with a "+N" overflow chip. */
export function AvatarStack({
  people,
  max = 4,
  size = "md",
  className,
}: {
  people: Person[];
  max?: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const dim = size === "sm" ? "size-6 text-[10px]" : "size-8 text-xs";

  return (
    <div className={cn("flex -space-x-2", className)}>
      {shown.map((p) => (
        <div
          key={p.id}
          title={displayName(p)}
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-card",
            dim
          )}
          style={{ backgroundImage: gradientFor(p.email) }}
        >
          {initialsOf(displayName(p))}
        </div>
      ))}
      {extra > 0 && (
        <div
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground ring-2 ring-card",
            dim
          )}
        >
          +{extra}
        </div>
      )}
    </div>
  );
}
