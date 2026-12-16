"use client";

import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { ArrowLeftIcon, KanbanSquareIcon, WorkflowIcon, PencilRulerIcon } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { SidebarUser } from "@/components/SidebarUser";
import { gradientFor, initialsOf } from "@/lib/visual";
import { useProject } from "@/app/projects/[projectName]/hooks/useProject";

export default function ProjectSidebar() {
  const pathname = usePathname();
  const { projectName } = useParams<{ projectName: string }>();
  // Real name from the API (already cached by the page); the URL slug is only the fallback while loading.
  const { data: project } = useProject(projectName);
  const name: string = project?.name ?? decodeURIComponent(projectName ?? "").replace(/-/g, " ");

  const links = [
    { name: "Board", href: `/projects/${projectName}/tasks`, icon: KanbanSquareIcon },
    { name: "Flow diagrams", href: `/projects/${projectName}/flow-diagram`, icon: WorkflowIcon },
    { name: "Whiteboard", href: `/projects/${projectName}/drawing-board`, icon: PencilRulerIcon },
  ];

  return (
    <div className="flex h-screen w-64 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="px-3 pt-4">
        <Link
          href="/projects"
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
          All projects
        </Link>
      </div>

      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white shadow-soft ring-1 ring-inset ring-white/20"
          style={{ backgroundImage: gradientFor(name) }}
          aria-hidden
        >
          {initialsOf(name)}
        </div>
        <div className="min-w-0 leading-tight">
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-sidebar-foreground" title={name}>
            {name}
          </h2>
          <p className="text-xs text-muted-foreground">Project</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-1">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
          Workspace
        </p>
        <ul className="space-y-1">
          {links.map((item) => (
            <li key={item.name}>
              <NavLink
                href={item.href}
                icon={item.icon}
                label={item.name}
                active={pathname === item.href || pathname.startsWith(item.href + "/")}
              />
            </li>
          ))}
        </ul>
      </nav>

      <SidebarUser />
    </div>
  );
}
