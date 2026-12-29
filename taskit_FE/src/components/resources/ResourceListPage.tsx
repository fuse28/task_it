"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";
import MainLayout from "@/components/MainLayout";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ResourceCard } from "@/components/ResourceCard";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/ui/button";
import { Skeletons } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useOpenWithFeedback } from "@/hooks/useOpenWithFeedback";
import { useProject } from "@/app/projects/[projectName]/hooks/useProject";
import { notifyError } from "@/lib/notify";
import { CreateResourceModal } from "./CreateResourceModal";
import type { ResourceKind } from "./resourceKinds";
import { formatDate } from "@/lib/format";

interface ResourceSummary {
  id: number;
  name: string;
  updatedAt: string;
}

interface ResourceListPageProps {
  kind: ResourceKind;
  useList: (projectId: number) => UseQueryResult<ResourceSummary[]>;
  useCreate: () => UseMutationResult<{ id: number }, Error, { projectId: number; name: string }>;
  useDelete: (projectId: number) => UseMutationResult<unknown, Error, number>;
}

/** The list screen shared by whiteboards and flow diagrams. */
export function ResourceListPage({ kind, useList, useCreate, useDelete }: ResourceListPageProps) {
  const isAuthenticated = useRequireAuth();
  const { projectName } = useParams<{ projectName: string }>();
  const project = useProject(projectName);
  const projectId = project.data?.id ?? 0;
  const list = useList(projectId);
  const create = useCreate();
  const remove = useDelete(projectId);
  const [createOpen, setCreateOpen] = useState(false);
  const opener = useOpenWithFeedback();
  const hrefOf = (id: number) => `/projects/${projectName}/${kind.path}/${id}`;

  function handleDelete(id: number, name: string) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    remove.mutate(id, {
      onSuccess: () => toast.success(`Deleted "${name}"`),
      onError: (error) => notifyError(error, `Failed to delete ${kind.noun}`),
    });
  }

  if (!isAuthenticated) return null;

  const items = list.data ?? [];
  const error = project.error ?? list.error;
  const isLoading = project.isLoading || (!!project.data && list.isLoading);
  const newButton = project.data && (
    <Button variant="brand" size="lg" onClick={() => setCreateOpen(true)}>
      <PlusIcon className="size-4" />
      New {kind.noun}
    </Button>
  );

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader eyebrow={kind.eyebrow} title={kind.title} description={kind.description} actions={newButton} />

        {error ? (
          <ErrorState error={error} onRetry={() => (project.error ? project.refetch() : list.refetch())} />
        ) : isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeletons count={3} className="h-44 rounded-2xl" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={kind.emptyIcon}
            title={kind.emptyTitle}
            description={kind.emptyDescription}
            action={newButton}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item, index) => (
              <ResourceCard
                key={item.id}
                index={index}
                kind={kind.card}
                title={item.name}
                subtitle={`Updated ${formatDate(item.updatedAt)}`}
                onOpen={() => opener.open(item.id, hrefOf(item.id))}
                onPrefetch={() => opener.prefetch(hrefOf(item.id))}
                openState={opener.stateOf(item.id)}
                onDelete={() => handleDelete(item.id, item.name)}
              />
            ))}
          </div>
        )}

        {project.data && (
          <CreateResourceModal
            kind={kind}
            create={create}
            open={createOpen}
            onOpenChange={setCreateOpen}
            currentProjectId={project.data.id}
          />
        )}
      </div>
    </MainLayout>
  );
}
