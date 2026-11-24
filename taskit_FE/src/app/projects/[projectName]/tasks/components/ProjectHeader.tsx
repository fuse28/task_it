"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { InlineEditableText } from "@/components/InlineEditableText";
import { useUpdateProject } from "@/app/projects/hooks/project";
import { slugify } from "@/lib/utils";
import { AiPlanDialog } from "../../ai/components/AiPlanDialog";
import { MembersDialog } from "../../members/components/MembersDialog";
import type { TeamMember } from "../types";

interface ProjectHeaderProps {
  projectId: number;
  name: string;
  description?: string;
  team: TeamMember[];
}

export function ProjectHeader({ projectId, name, description, team }: ProjectHeaderProps) {
  const router = useRouter();
  const updateProject = useUpdateProject();

  function saveTitle(next: string) {
    updateProject.mutate(
      { projectId, data: { name: next } },
      {
        onSuccess: () => router.replace(`/projects/${slugify(next)}/tasks`),
        onError: () => toast.error("Failed to rename project"),
      }
    );
  }

  function saveDescription(next: string) {
    updateProject.mutate(
      { projectId, data: { description: next } },
      { onError: () => toast.error("Failed to update description") }
    );
  }

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0 flex-1">
      <InlineEditableText
        value={name}
        onSave={saveTitle}
        allowEmpty={false}
        className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
      />
      <InlineEditableText
        value={description ?? ""}
        onSave={saveDescription}
        placeholder="Add a description..."
        as="textarea"
        rows={1}
        className="text-sm text-muted-foreground"
      />
    </div>
    <div className="flex items-center gap-2">
      <AiPlanDialog projectId={projectId} />
      <MembersDialog projectId={projectId} team={team} />
    </div>
    </div>
  );
}
