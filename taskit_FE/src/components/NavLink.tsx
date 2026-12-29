"use client";

import Link, { useLinkStatus } from "next/link";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

/** Sidebar link with an active indicator bar. Used by both sidebars. */
export function NavLink({
  href,
  icon,
  label,
  active,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
      )}
    >
      <NavLinkContent icon={icon} label={label} active={active} />
    </Link>
  );
}

/**
 * Lives INSIDE the Link because useLinkStatus reports on its parent Link: `pending` is true from
 * the click until the new page shows, so the item can say "loading" instead of looking stuck.
 */
function NavLinkContent({ icon: Icon, label, active }: { icon: LucideIcon; label: string; active: boolean }) {
  const { pending } = useLinkStatus();
  const highlighted = active || pending;
  return (
    <>
      <span
        className={cn(
          "absolute top-1/2 -left-3 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
          highlighted ? "opacity-100" : "opacity-0"
        )}
      />
      {pending ? (
        <Spinner className="size-[18px] text-primary" />
      ) : (
        <Icon
          className={cn(
            "size-[18px] transition-colors",
            active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
          )}
        />
      )}
      <span>{label}</span>
      {pending && <span className="sr-only">Loading…</span>}
    </>
  );
}
