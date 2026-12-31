import { Card } from "@/components/ui/card";
import { AvatarStack } from "@/components/AvatarStack";
import { useAllProjects, useDeleteProject } from "../hooks/project";
import { Button } from "@/components/ui/button";
import { ArrowUpRightIcon, TrashIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useOpenWithFeedback } from "@/hooks/useOpenWithFeedback";
import { OpeningOverlay, openingCardClass } from "@/components/OpeningOverlay";
import { cn, projectPath } from "@/lib/utils";
import { gradientFor, initialsOf } from "@/lib/visual";
import { formatDate } from "@/lib/format";
import { useCurrentUser } from "@/hooks/useCurrentUser";

interface Member {
  id: string;
  name?: string;
  email: string;
}

interface Project {
  id: number;
  name: string;
  description?: string;
  team: Member[];
  ownerId?: number | null;
  createdAt: string;
}

function ProjectList({ projectListData }: { projectListData: Project[] }) {
  const { mutateAsync: deleteProject } = useDeleteProject();
  const { refetch } = useAllProjects();
  const handleDeleteProject = async (projectId: number) => {
    await deleteProject(projectId);
    refetch();
  };
  const opener = useOpenWithFeedback();
  const { data: me } = useCurrentUser();

  return (
    <>
      {projectListData.map((project, index) => {
        const openState = opener.stateOf(project.id);
        return (
        <Card
          key={project.id}
          aria-busy={openState === "opening"}
          style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
          className={cn(
            "animate-fade-up group relative gap-0 overflow-hidden py-0 transition-all duration-200 hover:-translate-y-1 hover:shadow-lift",
            openingCardClass(openState)
          )}
        >
          {openState === "opening" && <OpeningOverlay name={project.name} />}
          {/* Cover */}
          <div className="relative h-24" style={{ backgroundImage: gradientFor(project.name) }}>
            <div className="bg-dots pointer-events-none absolute inset-0 opacity-40 [--foreground:white]" />
            <div className="absolute -bottom-6 left-5 flex size-12 items-center justify-center rounded-xl bg-card text-sm font-semibold text-foreground shadow-soft ring-4 ring-card">
              {initialsOf(project.name)}
            </div>

            {/* Only the owner can delete a project (null owner: legacy, anyone on the team). */}
            {(project.ownerId == null || project.ownerId === me?.id) && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${project.name}`}
                  className="relative z-10 float-right m-3 text-white/80 opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/25 hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <TrashIcon className="size-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete &ldquo;{project.name}&rdquo;?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes the project with all its tasks, diagrams and drawings. This
                    cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-white hover:bg-destructive/90"
                    onClick={() => handleDeleteProject(project.id)}
                  >
                    Delete project
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            )}
          </div>

          {/* Body */}
          <div className="space-y-4 px-5 pt-9 pb-5">
            <div className="space-y-1">
              {/* The title button stretches over the whole card (after:inset-0), so the card is one big click target. */}
              <button
                type="button"
                onClick={() => opener.open(project.id, projectPath(project))}
                // Start loading the page as soon as the pointer is on the card (production builds).
                onMouseEnter={() => opener.prefetch(projectPath(project))}
                className="flex w-full items-center justify-between gap-2 text-left text-lg font-semibold tracking-tight text-foreground outline-none after:absolute after:inset-0 after:z-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:rounded-2xl"
              >
                <span className="truncate">{project.name}</span>
                <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
              </button>
              <p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
                {project.description || "No description yet."}
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <AvatarStack people={project.team} />
              <span className="text-xs text-muted-foreground">
                Created{" "}
                {formatDate(project.createdAt)}
              </span>
            </div>
          </div>
        </Card>
        );
      })}
    </>
  );
}

export default ProjectList;
