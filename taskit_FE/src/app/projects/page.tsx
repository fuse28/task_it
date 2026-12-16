"use client";

import { useMemo, useState } from "react";
import MainLayout from "../../components/MainLayout";
import CreateProjectModal from "@/common/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { useAllProjects } from "./hooks/project";
import ProjectList from "./components/projectList";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { FolderKanbanIcon, PlusIcon, SearchIcon } from "lucide-react";

export default function ProjectsPage() {
  const isAuthenticated = useRequireAuth();
  const [createProjectVisible, setCreateProjectVisible] = useState(false);
  const [search, setSearch] = useState("");
  const { data: projectListData = [], isLoading, isError, error, refetch, isRefetching } = useAllProjects(isAuthenticated);

  const filteredProjects = useMemo(() => {
    if (!search.trim()) return projectListData;
    const query = search.trim().toLowerCase();
    return projectListData.filter((project: { name?: string }) =>
      project.name?.toLowerCase().includes(query)
    );
  }, [projectListData, search]);

  if (!isAuthenticated) return null;

  return (
    <MainLayout>
      <div className="mx-auto max-w-7xl space-y-8">
        <PageHeader
          eyebrow={isLoading ? "Projects" : `${projectListData.length} ${projectListData.length === 1 ? "project" : "projects"}`}
          title="Projects"
          description="Every project, board and idea in one place."
          actions={
            <>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search projects…"
                  className="pl-10 sm:w-64"
                />
              </div>
              <Button variant="brand" size="lg" onClick={() => setCreateProjectVisible(true)}>
                <PlusIcon className="size-4" />
                New project
              </Button>
            </>
          }
        />

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-60 rounded-2xl" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} retrying={isRefetching} />
        ) : projectListData.length > 0 ? (
          filteredProjects.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              <ProjectList projectListData={filteredProjects} />
            </div>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="No matching projects"
              description={`Nothing matches "${search}". Try a different name.`}
            />
          )
        ) : (
          <EmptyState
            icon={FolderKanbanIcon}
            title="Create your first project"
            description="A project holds your board, flow diagrams and whiteboards. Invite teammates once it exists."
            action={
              <Button variant="brand" size="lg" onClick={() => setCreateProjectVisible(true)}>
                <PlusIcon className="size-4" />
                New project
              </Button>
            }
          />
        )}

        <CreateProjectModal
          visible={createProjectVisible}
          setVisible={(visible) => setCreateProjectVisible(visible)}
        />
      </div>
    </MainLayout>
  );
}
