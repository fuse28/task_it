"use client";

import { useRouter } from "next/navigation";
import { LogOutIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/session";
import { gradientFor, initialsOf } from "@/lib/visual";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** Signed-in user card + theme and sign-out controls. Shared by both sidebars. */
export function SidebarUser() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useCurrentUser();

  async function handleLogout() {
    await signOut(queryClient);
    router.replace("/auth");
  }

  const label = user?.name || user?.email;

  return (
    <div className="space-y-3 border-t border-sidebar-border p-3">
      <div className="flex items-center gap-2.5 rounded-xl bg-sidebar-accent/50 p-2">
        {isLoading ? (
          <>
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-8 flex-1" />
          </>
        ) : (
          <>
            <div
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white shadow-xs ring-2 ring-sidebar"
              style={{ backgroundImage: gradientFor(user?.email ?? "user") }}
              aria-hidden
            >
              {initialsOf(label)}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium text-sidebar-foreground">{user?.name || "Account"}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </>
        )}
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOutIcon className="size-4" />
        </Button>
      </div>
    </div>
  );
}
