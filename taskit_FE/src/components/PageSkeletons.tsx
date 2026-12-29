import MainLayout from "@/components/MainLayout";
import { Skeleton, Skeletons } from "@/components/ui/skeleton";

/**
 * Placeholders that Next.js shows (through each route's loading.tsx) the moment a page is opened,
 * while its code and data load. Each one roughly matches the shape of the real page.
 */

function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-80 max-w-full" />
    </div>
  );
}

function Shell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <MainLayout>
      <div className="space-y-6" role="status" aria-label={label}>
        {children}
      </div>
    </MainLayout>
  );
}

/** Lists of cards: projects, whiteboards, flow diagrams. */
export function CardGridSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <Shell label={label}>
      <HeaderSkeleton />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <Skeletons count={3} className="h-52 rounded-2xl" />
      </div>
    </Shell>
  );
}

/** The project board: title, section tabs and stage columns. */
export function BoardSkeleton() {
  return (
    <Shell label="Loading project">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex gap-2">
        <Skeletons count={3} className="h-9 w-28 rounded-full" />
      </div>
      <div className="flex gap-4 overflow-hidden">
        <Skeletons count={3} className="h-72 w-72 shrink-0 rounded-2xl" />
      </div>
    </Shell>
  );
}

/** The dashboard: stat tiles, then the task list and side panels. */
export function DashboardSkeleton() {
  return (
    <Shell label="Loading dashboard">
      <HeaderSkeleton />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Skeletons count={4} className="h-[110px] rounded-2xl sm:h-[96px]" />
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl xl:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </Shell>
  );
}

/** A whiteboard or flow diagram editor: toolbar, then the canvas. */
export function EditorSkeleton({ label = "Loading editor" }: { label?: string }) {
  return (
    <Shell label={label}>
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <Skeleton className="h-[70vh] w-full rounded-2xl" />
    </Shell>
  );
}
