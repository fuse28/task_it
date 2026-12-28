"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { UseMutationResult } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAllProjects } from "@/app/projects/hooks/project";
import { projectPath } from "@/lib/utils";
import { notifyError } from "@/lib/notify";
import type { ResourceKind } from "./resourceKinds";

type CreateMutation = UseMutationResult<{ id: number }, Error, { projectId: number; name: string }>;

interface CreateResourceModalProps {
  kind: ResourceKind;
  create: CreateMutation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentProjectId: number;
}

/** "New whiteboard" / "New flow diagram": a name and a project, then open the new item. */
export function CreateResourceModal({ kind, create, open, onOpenChange, currentProjectId }: CreateResourceModalProps) {
  const router = useRouter();
  const { data: projects = [] } = useAllProjects(open);

  const [name, setName] = useState("");
  const [projectId, setProjectId] = useState(String(currentProjectId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setName("");
      setProjectId(String(currentProjectId));
      setError("");
    }
  }, [open, currentProjectId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Name is required");
      return;
    }

    create.mutate(
      { projectId: Number(projectId), name: trimmed },
      {
        onSuccess: (created) => {
          onOpenChange(false);
          const project = projects.find((p: { id: number }) => p.id === Number(projectId));
          if (project) router.push(`${projectPath(project, kind.path)}/${created.id}`);
        },
        onError: (err) => notifyError(err, `Failed to create ${kind.noun}`),
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New {kind.noun}</DialogTitle>
            <DialogDescription>Give it a name. You can rename it any time.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="resourceName">Name</Label>
              <Input
                id="resourceName"
                placeholder={kind.placeholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>

            <div className="grid gap-2">
              <Label>Project</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project: { id: number; name: string }) => (
                    <SelectItem key={project.id} value={String(project.id)}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="brand" disabled={create.isPending}>
              {create.isPending ? "Creating…" : `Create ${kind.noun}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
