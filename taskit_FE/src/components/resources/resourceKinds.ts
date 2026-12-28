import { PencilRulerIcon, WorkflowIcon, type LucideIcon } from "lucide-react";

/** Everything that differs between the whiteboard and flow diagram screens. */
export interface ResourceKind {
  /** Lower-case name used in buttons and messages. */
  noun: string;
  /** URL segment under /projects/[projectName]/. */
  path: string;
  /** Which preview the card draws. */
  card: "board" | "flow";
  placeholder: string;
  eyebrow: string;
  title: string;
  description: string;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
}

export const WHITEBOARD: ResourceKind = {
  noun: "whiteboard",
  path: "drawing-board",
  card: "board",
  placeholder: "e.g. UI Wireframe",
  eyebrow: "Whiteboards",
  title: "Whiteboard",
  description: "Sketch ideas, wireframes and diagrams on an infinite canvas.",
  emptyIcon: PencilRulerIcon,
  emptyTitle: "Start a whiteboard",
  emptyDescription: "A blank, infinite canvas for rough ideas. Everything you draw is saved automatically.",
};

export const FLOW_DIAGRAM: ResourceKind = {
  noun: "diagram",
  path: "flow-diagram",
  card: "flow",
  placeholder: "e.g. Checkout Flow",
  eyebrow: "Diagrams",
  title: "Flow diagrams",
  description: "Map out processes, user journeys and system flows with connectors and shapes.",
  emptyIcon: WorkflowIcon,
  emptyTitle: "Draw your first flow",
  emptyDescription:
    "Boxes, decisions and arrows: sketch a process once and keep it next to the tasks that build it.",
};
