"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Tldraw, type Editor } from "tldraw";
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
import { ArrowLeftIcon, CheckIcon, Loader2Icon, Trash2Icon } from "lucide-react";

type SaveStatus = "saved" | "dirty" | "saving" | "error";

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
  const dirty = useRef(false);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const { mutate: saveDrawing } = updateDrawing;

  const save = useCallback(
    (target: ReturnType<typeof createTLStore>) => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
      saveTimeout.current = null;
      if (!dirty.current) return;
      dirty.current = false;
      setStatus("saving");
      saveDrawing(
        { data: getSnapshot(target) },
        {
          onSuccess: () => setStatus(dirty.current ? "dirty" : "saved"),
          onError: () => {
            dirty.current = true;
            setStatus("error");
            toast.error("Failed to save changes");
          },
        }
      );
    },
    [saveDrawing]
  );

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
        dirty.current = true;
        setStatus((cur) => (cur === "saving" ? cur : "dirty"));
        if (saveTimeout.current) clearTimeout(saveTimeout.current);
        saveTimeout.current = setTimeout(() => save(store), 800);
      },
      { source: "user", scope: "document" }
    );

    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);

    return () => {
      unlisten();
      window.removeEventListener("beforeunload", warn);
      // Leaving the page: write any pending change instead of dropping it.
      save(store);
    };
  }, [store, save]);

  // Keep the canvas theme in sync with the app theme toggle.
  const handleMount = useCallback((editor: Editor) => {
    const apply = () =>
      editor.user.updateUserPreferences({
        colorScheme: document.documentElement.classList.contains("dark") ? "dark" : "light",
      });
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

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
          <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {status === "saving" ? (
              <>
                <Loader2Icon className="size-3.5 animate-spin" /> Saving…
              </>
            ) : status === "dirty" ? (
              "Unsaved changes"
            ) : status === "error" ? (
              <span className="text-destructive">Save failed</span>
            ) : (
              <>
                <CheckIcon className="size-3.5" /> Saved
              </>
            )}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            disabled={isLoading || deleteDrawing.isPending}
          >
            <Trash2Icon className="size-4 text-destructive" />
          </Button>
          </div>
        </div>

        <div className="relative flex-1 overflow-hidden rounded-lg border border-border">
          {isLoading || !store ? (
            <div className="flex h-full items-center justify-center bg-card">
              <Skeleton className="h-3/4 w-3/4 rounded-xl" />
            </div>
          ) : (
            <Tldraw store={store} onMount={handleMount} />
          )}
        </div>
      </div>
    </MainLayout>
  );
}
