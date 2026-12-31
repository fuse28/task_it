"use client";

import { useRouter } from "next/navigation";
import { InlineEditableText } from "@/components/InlineEditableText";
import { useUpdateProject } from "@/app/projects/hooks/project";
import { projectPath } from "@/lib/utils";
import { AssistantSheet } from "../../ai/components/AssistantSheet";
import { AiPlanDialog } from "../../ai/components/AiPlanDialog";
import { MembersDialog } from "../../members/components/MembersDialog";
import type { TeamMember } from "../types";
import { notifyError } from "@/lib/notify";
import { useCurrentUser } from "@/hooks/useCurrentUser";

interface ProjectHeaderProps {
  projectId: number;
  name: string;
  description?: string;
  team: TeamMember[];
  ownerId?: number | null;
}

export function ProjectHeader({ projectId, name, description, team, ownerId }: ProjectHeaderProps) {
  const router = useRouter();
  const { data: me } = useCurrentUser();
  // Only the owner can rename the project (a project without an owner falls back to everyone).
  const isOwner = ownerId == null || ownerId === me?.id;
  const updateProject = useUpdateProject();

  function saveTitle(next: string) {
    updateProject.mutate(
      { projectId, data: { name: next } },
      {
        onSuccess: () => router.replace(projectPath({ id: projectId, name: next })),
        onError: (error) => notifyError(error, "Failed to rename project"),
      }
    );
  }

  function saveDescription(next: string) {
    updateProject.mutate(
      { projectId, data: { description: next } },
      { onError: (error) => notifyError(error, "Failed to update description") }
    );
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
      {isOwner ? (
        <>
          <InlineEditableText
            value={name}
            onSave={saveTitle}
            allowEmpty={false}
            className="text-[28px] font-semibold tracking-tight text-foreground sm:text-3xl"
          />
          <InlineEditableText
            value={description ?? ""}
            onSave={saveDescription}
            placeholder="Add a description..."
            as="textarea"
            rows={1}
            className="text-sm text-muted-foreground"
          />
        </>
      ) : (
        <>
          <h1 className="truncate text-[28px] font-semibold tracking-tight text-foreground sm:text-3xl">
            {name}
          </h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </>
      )}
    </div>
    <div className="flex items-center gap-2">
      <AssistantSheet projectId={projectId} />
      <AiPlanDialog projectId={projectId} />
      <MembersDialog projectId={projectId} team={team} ownerId={ownerId ?? null} />
    </div>
    </div>
  );
}
