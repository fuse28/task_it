import { BotIcon, KanbanSquareIcon, SparklesIcon, WorkflowIcon } from "lucide-react";
import { Logo } from "@/components/Logo";

const FEATURES = [
  { icon: KanbanSquareIcon, title: "Boards that keep up", text: "Drag tasks across stages, sections and teammates." },
  { icon: WorkflowIcon, title: "Think visually", text: "Flow diagrams and a whiteboard live next to your tasks." },
  { icon: BotIcon, title: "An assistant that asks first", text: "Plan, search and update the board. You approve every change." },
];

/** A tiny static board, drawn with divs, so the sign-in page shows the product instead of a stock photo. */
function MiniBoard() {
  const col = (title: string, cards: { t: string; tag?: string; tone?: string }[]) => (
    <div className="w-40 shrink-0 rounded-xl bg-white/[0.06] p-2.5 ring-1 ring-white/10">
      <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium text-white/70">
        {title}
        <span className="rounded-full bg-white/10 px-1.5 text-[10px]">{cards.length}</span>
      </div>
      <div className="space-y-2">
        {cards.map((c) => (
          <div key={c.t} className="rounded-lg bg-white/95 p-2.5 text-[11px] font-medium text-slate-800 shadow-sm">
            {c.t}
            {c.tag && (
              <div className="mt-1.5 flex items-center gap-1">
                <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${c.tone}`}>{c.tag}</span>
                <span className="size-4 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative animate-float">
      <div className="flex gap-3 rounded-2xl bg-slate-950/40 p-3 shadow-pop ring-1 ring-white/15 backdrop-blur-md">
        {col("To do", [
          { t: "Design login flow", tag: "High", tone: "bg-orange-100 text-orange-700" },
          { t: "Write release notes", tag: "Low", tone: "bg-sky-100 text-sky-700" },
        ])}
        {col("In progress", [{ t: "Build login UI form", tag: "Urgent", tone: "bg-rose-100 text-rose-700" }])}
        <div className="hidden xl:block">{col("Done", [{ t: "Set up database", tag: "Medium", tone: "bg-amber-100 text-amber-700" }])}</div>
      </div>
      <div className="absolute -bottom-5 -left-6 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[11px] font-medium text-slate-700 shadow-lift">
        <span className="flex size-6 items-center justify-center rounded-lg bg-brand-gradient">
          <SparklesIcon className="size-3.5 text-white" />
        </span>
        Move 3 overdue tasks to Blocked?
        <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white">Approve</span>
      </div>
    </div>
  );
}

export function AuthShowcase() {
  return (
    <div className="relative hidden overflow-hidden bg-[oklch(0.17_0.05_280)] lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="bg-aurora pointer-events-none absolute inset-0 opacity-90" />
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [--foreground:white]" />

      <div className="relative">
        <div className="[&_span]:!text-white">
          <Logo />
        </div>
      </div>

      <div className="relative max-w-xl space-y-10">
        <div className="space-y-4">
          <h2 className="animate-fade-up text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-5xl">
            Plan work.
            <br />
            <span className="bg-gradient-to-r from-indigo-200 via-violet-200 to-sky-200 bg-clip-text text-transparent">
              Ship it faster.
            </span>
          </h2>
          <p className="max-w-md text-base text-white/70">
            One workspace for tasks, diagrams and ideas, with an AI assistant that never changes anything without your say-so.
          </p>
        </div>

        <div className="pb-6">
          <MiniBoard />
        </div>

        <ul className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="space-y-1.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/15">
                <Icon className="size-4 text-white" />
              </div>
              <p className="text-sm font-medium text-white">{title}</p>
              <p className="text-xs leading-relaxed text-white/60">{text}</p>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-white/40">© {new Date().getFullYear()} TaskIt. All rights reserved.</p>
    </div>
  );
}
