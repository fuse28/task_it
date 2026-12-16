"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import MainLayout from "@/components/MainLayout";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ResourceCard } from "@/components/ResourceCard";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useProject } from "../hooks/useProject";
import { toast } from "sonner";
import { useDeleteDrawing, useDrawings } from "./hooks/useDrawings";
import { CreateDrawingModal } from "./components/CreateDrawingModal";
import { PencilRulerIcon, PlusIcon } from "lucide-react";
import { notifyError } from "@/lib/notify";

export default function DrawingBoardListPage() {
  const isAuthenticated = useRequireAuth();
  const router = useRouter();
  const { projectName } = useParams<{ projectName: string }>();
  const { data: project, isLoading: projectLoading, error: projectError, refetch: refetchProject } = useProject(projectName);
  const { data: drawings = [], isLoading: drawingsLoading, error: listError, refetch: refetchList } = useDrawings(
    project?.id ?? 0
  );
  const [createOpen, setCreateOpen] = useState(false);
  const deleteDrawing = useDeleteDrawing(project?.id ?? 0);

  function handleDelete(id: number, name: string) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    deleteDrawing.mutate(id, {
      onSuccess: () => toast.success("Drawing deleted"),
      onError: (error) => notifyError(error, "Failed to delete drawing"),
    });
  }

  if (!isAuthenticated) return null;

  const isLoading = projectLoading || (!!project && drawingsLoading);

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Whiteboards"
          title="Whiteboard"
          description="Sketch ideas, wireframes and diagrams on an infinite canvas."
          actions={
            project && (
              <Button variant="brand" size="lg" onClick={() => setCreateOpen(true)}>
                <PlusIcon className="size-4" />
                New whiteboard
              </Button>
            )
          }
        />

        {projectError || listError ? (
          <ErrorState
            error={projectError ?? listError}
            onRetry={() => (projectError ? refetchProject() : refetchList())}
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        ) : drawings.length === 0 ? (
          <EmptyState
            icon={PencilRulerIcon}
            title="Start a whiteboard"
            description="A blank, infinite canvas for rough ideas. Everything you draw is saved automatically."
            action={
              project && (
                <Button variant="brand" size="lg" onClick={() => setCreateOpen(true)}>New whiteboard</Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {drawings.map((drawing, index) => (
              <ResourceCard
                key={drawing.id}
                index={index}
                kind="board"
                title={drawing.name}
                subtitle={`Updated ${new Date(drawing.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`}
                onOpen={() => router.push(`/projects/${projectName}/drawing-board/${drawing.id}`)}
                onDelete={() => handleDelete(drawing.id, drawing.name)}
              />
            ))}
          </div>
        )}

        {project && (
          <CreateDrawingModal
            open={createOpen}
            onOpenChange={setCreateOpen}
            currentProjectId={project.id}
          />
        )}
      </div>
    </MainLayout>
  );
}
