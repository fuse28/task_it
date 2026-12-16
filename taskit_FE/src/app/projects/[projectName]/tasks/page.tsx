"use client";

import { useParams } from "next/navigation";
import MainLayout from "@/components/MainLayout";
import { ErrorState } from "@/components/ErrorState";
import { getStatus } from "@/lib/errors";
import { ProjectHeader } from "./components/ProjectHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useProject } from "../hooks/useProject";
import Board from "./components/Board";
import { FolderXIcon } from "lucide-react";

export default function TaskPage() {
  const isAuthenticated = useRequireAuth();
  const { projectName } = useParams<{ projectName: string }>();
  const { data: project, isLoading, isError, error, refetch, isRefetching } = useProject(projectName);

  if (!isAuthenticated) return null;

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
          />
        ) : (
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {decodeURIComponent(projectName ?? "")}
          </h1>
        )}

        {isLoading ? (
          <div className="flex gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-64 w-64 shrink-0 rounded-xl" />
            ))}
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
