"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import MainLayout from "@/components/MainLayout";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useProject } from "../hooks/useProject";
import { useDrawings } from "./hooks/useDrawings";
import { CreateDrawingModal } from "./components/CreateDrawingModal";
import { PencilRulerIcon, PlusIcon } from "lucide-react";

export default function DrawingBoardListPage() {
  const isAuthenticated = useRequireAuth();
  const router = useRouter();
  const { projectName } = useParams<{ projectName: string }>();
  const { data: project, isLoading: projectLoading } = useProject(projectName);
  const { data: drawings = [], isLoading: drawingsLoading } = useDrawings(
    project?.id ?? 0
  );
  const [createOpen, setCreateOpen] = useState(false);

  if (!isAuthenticated) return null;

  const isLoading = projectLoading || (!!project && drawingsLoading);

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          title="Drawing Board"
          description="Create sketches, wireframes, and visual designs for this project"
          actions={
            project && (
              <Button onClick={() => setCreateOpen(true)}>
                <PlusIcon className="size-4" />
                New Drawing
              </Button>
            )
          }
        />

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : drawings.length === 0 ? (
          <EmptyState
            icon={PencilRulerIcon}
            title="No drawings yet"
            description="Create your first drawing to start sketching."
            action={
              project && (
                <Button onClick={() => setCreateOpen(true)}>New Drawing</Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {drawings.map((drawing) => (
              <Card
                key={drawing.id}
                className="cursor-pointer transition-shadow hover:shadow-md"
                onClick={() =>
                  router.push(`/projects/${projectName}/drawing-board/${drawing.id}`)
                }
              >
                <CardContent className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <PencilRulerIcon className="size-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-medium text-foreground">{drawing.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      Updated {new Date(drawing.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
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
