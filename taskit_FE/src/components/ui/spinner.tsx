import { Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The app's one loading spinner. Size and colour come from className (default: size-4, current colour). */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <>
      <Loader2Icon className={cn("size-4 shrink-0 animate-spin", className)} aria-hidden />
      {label && <span className="sr-only">{label}</span>}
    </>
  );
}
