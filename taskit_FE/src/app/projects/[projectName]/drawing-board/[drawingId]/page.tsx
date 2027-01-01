"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Tldraw, type Editor } from "tldraw";
import { createTLStore, getSnapshot, loadSnapshot } from "@tldraw/editor";
import "tldraw/tldraw.css";

import MainLayout from "@/components/MainLayout";
import { ErrorState } from "@/components/ErrorState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineEditableText } from "@/components/InlineEditableText";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import {
  useDrawing,
  useUpdateDrawing,
  useDeleteDrawing,
} from "../hooks/useDrawings";
import { ArrowLeftIcon, CheckIcon, Trash2Icon } from "lucide-react";
import { getStatus } from "@/lib/errors";
import { notifyError } from "@/lib/notify";
import { Spinner } from "@/components/ui/spinner";

type SaveStatus = "saved" | "dirty" | "saving" | "error";

// A failed save is retried by itself, backing off from 2s up to 30s.
const RETRY_MIN_MS = 2000;
const RETRY_MAX_MS = 30000;

export default function DrawingEditorPage() {
  const isAuthenticated = useRequireAuth();
  const router = useRouter();
  const { projectName, drawingId } = useParams<{
    projectName: string;
    drawingId: string;
  }>();
  const id = Number(drawingId);

  const { data: drawing, isLoading, isError, error, refetch, isRefetching } = useDrawing(id);
  const updateDrawing = useUpdateDrawing(id, drawing?.projectId ?? 0);
  const deleteDrawing = useDeleteDrawing(drawing?.projectId ?? 0);

  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const retryDelay = useRef(RETRY_MIN_MS);
  const failedBefore = useRef(false);
  // Set when someone else saved this board meanwhile: autosave stops until the page is reloaded,
  // so we never overwrite their work.
  const conflict = useRef(false);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const { mutate: saveDrawing } = updateDrawing;
  // Loading can fail (unreadable saved data). `loadAttempt` re-runs it; `startBlank` replaces the data on purpose.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [startBlank, setStartBlank] = useState(false);

  const save = useCallback(
    (target: ReturnType<typeof createTLStore>) => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
      saveTimeout.current = null;
      if (!dirty.current || conflict.current) return;
      dirty.current = false;
      setStatus("saving");
      saveDrawing(
        { data: getSnapshot(target) },
        {
          onSuccess: () => {
            retryDelay.current = RETRY_MIN_MS;
            failedBefore.current = false;
            setStatus(dirty.current ? "dirty" : "saved");
          },
          onError: (error) => {
            dirty.current = true;
            setStatus("error");
            if (getStatus(error) === 409) {
              conflict.current = true;
              notifyError(error, "Someone else changed this whiteboard. Reload the page.");
              return;
            }
            // Tell the user once, not on every retry.
            if (!failedBefore.current) {
              failedBefore.current = true;
              notifyError(error, "Failed to save changes");
            }
            // Keep trying: the drawing must not sit unsaved just because the connection blipped.
            saveTimeout.current = setTimeout(() => save(target), retryDelay.current);
            retryDelay.current = Math.min(retryDelay.current * 2, RETRY_MAX_MS);
          },
        }
      );
    },
    [saveDrawing]
  );

  // Build the editor's store from the saved data. If the saved data cannot be read we must NOT open an
  // empty editor: autosave would then overwrite the stored drawing with a blank one. Report it instead.
  const loaded = useMemo(() => {
    if (!drawing) return null;
    const s = createTLStore();
    if (!startBlank && drawing.data && Object.keys(drawing.data).length > 0) {
      try {
        loadSnapshot(s, drawing.data);
      } catch (err) {
        console.error("Failed to load drawing snapshot", err);
        return { store: null, failed: true as const };
      }
    }
    return { store: s, failed: false as const };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing?.id, loadAttempt, startBlank]);
  const store = loaded?.store ?? null;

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
    // The moment the connection is back, save what is waiting.
    const onOnline = () => save(store);
    window.addEventListener("online", onOnline);

    return () => {
      unlisten();
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", onOnline);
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
    // The camera is not saved, so a board whose content sits away from the origin would open looking empty.
    if (editor.getCurrentPageShapeIds().size > 0) editor.zoomToFit({ animation: { duration: 0 } });
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  function handleDelete() {
    if (!window.confirm(`Delete "${drawing?.name ?? "this whiteboard"}"? This cannot be undone.`)) return;
    deleteDrawing.mutate(id, {
      onSuccess: () => router.push(`/projects/${projectName}/drawing-board`),
      onError: (error) => notifyError(error, "Failed to delete drawing"),
    });
  }

  if (!isAuthenticated) return null;

  // Loading failed (missing, no access, offline...): say so, with a way out, instead of an endless skeleton.
  if (isError && !drawing) {
    return (
      <MainLayout>
        <ErrorState
          error={error}
          onRetry={() => refetch()}
          retrying={isRefetching}
          action={
            <Button variant="ghost" onClick={() => router.push(`/projects/${projectName}/drawing-board`)}>
              <ArrowLeftIcon className="size-4" />
              Back
            </Button>
          }
        />
      </MainLayout>
    );
  }

  if (loaded?.failed) {
    return (
      <MainLayout>
        <ErrorState
          title="This whiteboard can't be opened"
          message="Its saved data couldn't be read (it may have been saved by a different version). Nothing has been changed or deleted."
          onRetry={() => {
            setLoadAttempt((n) => n + 1);
            refetch();
          }}
          retrying={isRefetching}
          action={
            <>
              <Button variant="ghost" onClick={() => router.push(`/projects/${projectName}/drawing-board`)}>
                <ArrowLeftIcon className="size-4" />
                Back
              </Button>
              <Button
                variant="outline"
                className="text-destructive hover:text-destructive"
                onClick={() => {
                  if (
                    !window.confirm(
                      "This permanently replaces the unreadable data with an empty board. Continue?"
                    )
                  )
                    return;
                  updateDrawing.mutate(
                    { data: {} },
                    {
                      onSuccess: () => setStartBlank(true),
                      onError: (error) => notifyError(error, "Couldn't reset the whiteboard"),
                    }
                  );
                }}
              >
                Start a blank board
              </Button>
            </>
          }
        />
      </MainLayout>
    );
  }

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
                onSave={(next) =>
                  updateDrawing.mutate({ name: next }, { onError: (error) => notifyError(error, "Failed to rename drawing") })
                }
                allowEmpty={false}
                className="truncate text-xl font-semibold text-foreground"
              />
            )}
          </div>
          <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {status === "saving" ? (
              <>
                <Spinner className="size-3.5" /> Saving…
              </>
            ) : status === "dirty" ? (
              "Unsaved changes"
            ) : status === "error" ? (
              <span className="flex items-center gap-2 text-destructive">
                Couldn&apos;t save, retrying
                <button
                  type="button"
                  className="underline underline-offset-2 hover:no-underline"
                  onClick={() => store && save(store)}
                >
                  Retry now
                </button>
              </span>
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
