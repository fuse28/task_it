"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAllProjects } from "@/app/projects/hooks/project";
import { useCreateDrawing } from "../hooks/useDrawings";
import { slugify } from "@/lib/utils";
import { notifyError } from "@/lib/notify";

interface CreateDrawingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentProjectId: number;
}

export function CreateDrawingModal({
  open,
  onOpenChange,
  currentProjectId,
}: CreateDrawingModalProps) {
  const router = useRouter();
  const { data: projects = [] } = useAllProjects(open);
  const createDrawing = useCreateDrawing();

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

    createDrawing.mutate(
      { projectId: Number(projectId), name: trimmed },
      {
        onSuccess: (drawing) => {
          onOpenChange(false);
          const project = projects.find(
            (p: { id: number }) => p.id === Number(projectId)
          );
          const slug = project ? slugify(project.name) : undefined;
          if (slug) {
            router.push(`/projects/${slug}/drawing-board/${drawing.id}`);
          }
        },
        onError: (error) => notifyError(error, "Failed to create drawing"),
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New whiteboard</DialogTitle>
            <DialogDescription>Give it a name. You can rename it any time.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="drawingName">Name</Label>
              <Input
                id="drawingName"
                placeholder="e.g. UI Wireframe"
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
            <Button type="submit" variant="brand" disabled={createDrawing.isPending}>
              {createDrawing.isPending ? "Creating…" : "Create whiteboard"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
