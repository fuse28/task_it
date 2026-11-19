"use client";

import { useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Tldraw } from "tldraw";
import { createTLStore, getSnapshot, loadSnapshot } from "@tldraw/editor";
import "tldraw/tldraw.css";

import MainLayout from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineEditableText } from "@/components/InlineEditableText";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import {
  useDrawing,
  useUpdateDrawing,
  useDeleteDrawing,
} from "../hooks/useDrawings";
import { ArrowLeftIcon, Trash2Icon } from "lucide-react";

export default function DrawingEditorPage() {
  const isAuthenticated = useRequireAuth();
  const router = useRouter();
  const { projectName, drawingId } = useParams<{
    projectName: string;
    drawingId: string;
  }>();
  const id = Number(drawingId);

  const { data: drawing, isLoading } = useDrawing(id);
  const updateDrawing = useUpdateDrawing(id, drawing?.projectId ?? 0);
  const deleteDrawing = useDeleteDrawing(drawing?.projectId ?? 0);

  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const store = useMemo(() => {
    if (!drawing) return null;
    const s = createTLStore();
    if (drawing.data && Object.keys(drawing.data).length > 0) {
      try {
        loadSnapshot(s, drawing.data);
      } catch (err) {
        console.error("Failed to load drawing snapshot", err);
      }
    }
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing?.id]);

  useEffect(() => {
    if (!store) return;
    const unlisten = store.listen(
      () => {
        if (saveTimeout.current) clearTimeout(saveTimeout.current);
        saveTimeout.current = setTimeout(() => {
          const snapshot = getSnapshot(store);
          updateDrawing.mutate(
            { data: snapshot },
            { onError: () => toast.error("Failed to save changes") }
          );
        }, 800);
      },
      { source: "user", scope: "document" }
    );
    return () => {
      unlisten();
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  function handleDelete() {
    deleteDrawing.mutate(id, {
      onSuccess: () => router.push(`/projects/${projectName}/drawing-board`),
      onError: () => toast.error("Failed to delete drawing"),
    });
  }

  if (!isAuthenticated) return null;

  return (
    <MainLayout>
      <div className="flex h-[75vh] min-h-[500px] flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/projects/${projectName}/drawing-board`)}
            >
              <ArrowLeftIcon className="size-4" />
            </Button>
            {isLoading || !drawing ? (
              <Skeleton className="h-7 w-48" />
            ) : (
              <InlineEditableText
                value={drawing.name}
                onSave={(next) => updateDrawing.mutate({ name: next })}
                allowEmpty={false}
                className="text-xl font-semibold text-foreground"
              />
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            disabled={isLoading || deleteDrawing.isPending}
          >
            <Trash2Icon className="size-4 text-destructive" />
          </Button>
        </div>

        <div className="relative flex-1 overflow-hidden rounded-lg border border-border">
          {isLoading || !store ? (
            <div className="flex h-full items-center justify-center bg-card">
              <Skeleton className="h-3/4 w-3/4 rounded-xl" />
            </div>
          ) : (
            <Tldraw store={store} />
          )}
        </div>
      </div>
    </MainLayout>
  );
}
