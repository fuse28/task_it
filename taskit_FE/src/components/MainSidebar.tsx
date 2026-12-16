"use client";

import { usePathname } from "next/navigation";
import { LayoutDashboardIcon, FolderKanbanIcon } from "lucide-react";
import { Logo } from "@/components/Logo";
import { NavLink } from "@/components/NavLink";
import { SidebarUser } from "@/components/SidebarUser";

const navigationItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
  { name: "Projects", href: "/projects", icon: FolderKanbanIcon },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="flex h-screen w-64 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="px-5 pt-5 pb-4">
        <Logo />
      </div>

      <nav className="flex-1 px-3 py-2">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
          Workspace
        </p>
        <ul className="space-y-1">
          {navigationItems.map((item) => (
            <li key={item.name}>
              <NavLink
                href={item.href}
                icon={item.icon}
                label={item.name}
                active={pathname === item.href || (item.href === "/projects" && pathname === "/projects")}
              />
            </li>
          ))}
        </ul>
      </nav>

      <SidebarUser />
    </div>
  );
}
