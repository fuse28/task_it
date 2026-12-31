"use client";

import { useParams } from "next/navigation";
import MainLayout from "@/components/MainLayout";
import { ErrorState } from "@/components/ErrorState";
import { getStatus } from "@/lib/errors";
import { ProjectHeader } from "./components/ProjectHeader";
import { Skeleton, Skeletons } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useProject } from "../hooks/useProject";
import Board from "./components/Board";
import { FolderXIcon } from "lucide-react";
import { BoardSkeleton } from "@/components/PageSkeletons";

export default function TaskPage() {
  const isAuthenticated = useRequireAuth();
  const { projectName } = useParams<{ projectName: string }>();
  const { data: project, isLoading, isError, error, refetch, isRefetching } = useProject(projectName);

  // Keep showing the skeleton (not a blank page) while the sign-in check runs.
  if (!isAuthenticated) return <BoardSkeleton />;

  return (
    <MainLayout>
      <div className="space-y-6">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        ) : project ? (
          <ProjectHeader
            projectId={project.id}
            name={project.name}
            description={project.description}
            team={project.team ?? []}
            ownerId={project.ownerId}
          />
        ) : (
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {decodeURIComponent(projectName ?? "")}
          </h1>
        )}

        {isLoading ? (
          <div className="flex gap-4">
            <Skeletons count={3} className="h-64 w-64 shrink-0 rounded-xl" />
          </div>
        ) : isError && getStatus(error) !== 404 ? (
          <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : isError || !project ? (
          <EmptyState
            icon={FolderXIcon}
            title="Project not found"
            description="We couldn't load this project. It may have been deleted or renamed."
          />
        ) : (
          <Board projectId={project.id} team={project.team ?? []} />
        )}
      </div>
    </MainLayout>
  );
}
