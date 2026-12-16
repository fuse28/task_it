import { type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type Tone = "primary" | "success" | "warning" | "danger" | "info";

const TONES: Record<Tone, { tile: string; glow: string }> = {
  primary: { tile: "bg-primary/12 text-primary", glow: "from-primary/10" },
  success: { tile: "bg-success/12 text-success", glow: "from-success/10" },
  warning: { tile: "bg-warning/15 text-warning", glow: "from-warning/10" },
  danger: { tile: "bg-destructive/12 text-destructive", glow: "from-destructive/10" },
  info: { tile: "bg-info/12 text-info", glow: "from-info/10" },
};

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
  /** Legacy escape hatch for one-off tile colours. Prefer `tone`. */
  iconClassName?: string;
}

export function StatCard({ label, value, icon: Icon, tone = "primary", hint, iconClassName }: StatCardProps) {
  const t = TONES[tone];
  return (
    <Card className="group relative gap-0 overflow-hidden py-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <div className={cn("pointer-events-none absolute inset-0 bg-linear-to-br to-transparent opacity-0 transition-opacity group-hover:opacity-100", t.glow)} />
      <CardContent className="relative flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
        <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-11", t.tile, iconClassName)}>
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
          <p className="text-[28px] leading-8 font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
          {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
