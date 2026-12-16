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
import { useFlowDiagrams } from "./hooks/useFlowDiagrams";
import { CreateFlowDiagramModal } from "./components/CreateFlowDiagramModal";
import { WorkflowIcon, PlusIcon } from "lucide-react";

export default function FlowDiagramListPage() {
  const isAuthenticated = useRequireAuth();
  const router = useRouter();
  const { projectName } = useParams<{ projectName: string }>();
  const { data: project, isLoading: projectLoading, error: projectError, refetch: refetchProject } = useProject(projectName);
  const { data: diagrams = [], isLoading: diagramsLoading, error: listError, refetch: refetchList } = useFlowDiagrams(
    project?.id ?? 0
  );
  const [createOpen, setCreateOpen] = useState(false);

  if (!isAuthenticated) return null;

  const isLoading = projectLoading || (!!project && diagramsLoading);

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Diagrams"
          title="Flow diagrams"
          description="Map out processes, user journeys and system flows with connectors and shapes."
          actions={
            project && (
              <Button variant="brand" size="lg" onClick={() => setCreateOpen(true)}>
                <PlusIcon className="size-4" />
                New diagram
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
        ) : diagrams.length === 0 ? (
          <EmptyState
            icon={WorkflowIcon}
            title="Draw your first flow"
            description="Boxes, decisions and arrows: sketch a process once and keep it next to the tasks that build it."
            action={
              project && (
                <Button variant="brand" size="lg" onClick={() => setCreateOpen(true)}>New diagram</Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {diagrams.map((diagram, index) => (
              <ResourceCard
                key={diagram.id}
                index={index}
                kind="flow"
                title={diagram.name}
                subtitle={`Updated ${new Date(diagram.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`}
                onOpen={() => router.push(`/projects/${projectName}/flow-diagram/${diagram.id}`)}
              />
            ))}
          </div>
        )}

        {project && (
          <CreateFlowDiagramModal
            open={createOpen}
            onOpenChange={setCreateOpen}
            currentProjectId={project.id}
          />
        )}
      </div>
    </MainLayout>
  );
}
