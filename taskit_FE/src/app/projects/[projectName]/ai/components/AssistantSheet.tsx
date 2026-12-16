"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  BanIcon,
  SparklesIcon,
  CheckIcon,
  RotateCcwIcon,
  SendIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getErrorMessage, getStatus } from "@/lib/errors";
import { useChat, useResumeChat } from "../hooks/useAi";
import type { ChatResult, ProposalResult, ProposedAction } from "../service/ai.service";

interface Message {
  role: "user" | "assistant";
  content: string;
  proposals?: ProposedAction[];
  /** Set once the user has decided: what happened to each proposal. */
  outcome?: Record<string, ProposalResult>;
}

const SUGGESTIONS = [
  "What's overdue?",
  "Give me an overview of the board",
  "Create a task 'Write release notes' due next Friday",
];

function errorInfo(error: unknown) {
  return { status: getStatus(error), text: getErrorMessage(error, "Something went wrong. Please try again.") };
}

function Proposals({
  message,
  busy,
  onDecide,
}: {
  message: Message;
  busy: boolean;
  onDecide: (approvedIds: string[]) => void;
}) {
  const proposals = message.proposals ?? [];
  const [selected, setSelected] = useState(() => new Set(proposals.map((p) => p.id)));
  const decided = !!message.outcome;

  return (
    <div className="space-y-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3">
      <p className="text-xs font-semibold text-foreground">
        {decided ? "Changes" : "Waiting for your approval - nothing has changed yet"}
      </p>
      <ul className="space-y-1.5">
        {proposals.map((p) => {
          const result = message.outcome?.[p.id];
          return (
            <li key={p.id} className="flex items-start gap-2 text-xs">
              {decided ? (
                result?.ok ? (
                  <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-green-600" />
                ) : result?.declined ? (
                  <BanIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <XIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                )
              ) : (
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={selected.has(p.id)}
                  onChange={() =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (next.has(p.id)) next.delete(p.id);
                      else next.add(p.id);
                      return next;
                    })
                  }
                />
              )}
              <span
                className={cn(
                  "text-foreground",
                  result?.declined && "text-muted-foreground line-through",
                  result && !result.ok && !result.declined && "text-destructive"
                )}
              >
                {p.summary}
                {result && !result.ok && !result.declined && ` (${result.message})`}
              </span>
            </li>
          );
        })}
      </ul>
      {!decided && (
        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            className="h-7 text-xs"
            disabled={selected.size === 0 || busy}
            onClick={() => onDecide([...selected])}
          >
            {busy ? "Working…" : `Approve ${selected.size}`}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            disabled={busy}
            onClick={() => onDecide([])}
          >
            Decline all
          </Button>
        </div>
      )}
    </div>
  );
}

export function AssistantSheet({ projectId }: { projectId: number }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadId, setThreadId] = useState<string | undefined>();
  const [input, setInput] = useState("");
  const chat = useChat(projectId);
  const resume = useResumeChat(projectId);
  const endRef = useRef<HTMLDivElement>(null);

  // The conversation is paused while any proposal is still undecided.
  const awaitingIndex = messages.findIndex((m) => m.proposals && !m.outcome);
  const busy = chat.isPending || resume.isPending;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  function reset() {
    setMessages([]);
    setThreadId(undefined);
    setInput("");
  }

  function showResult(result: ChatResult) {
    setThreadId(result.threadId);
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: result.reply,
        proposals: result.status === "awaiting_approval" ? result.proposals : undefined,
      },
    ]);
  }

  function handleError(error: unknown) {
    const { status, text } = errorInfo(error);
    toast.error(text);
    // The server forgot this conversation (restart / expiry): start fresh next time.
    if (status === 404) setThreadId(undefined);
  }

  function send(text: string) {
    const message = text.trim();
    if (!message || busy || awaitingIndex !== -1) return;
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setInput("");
    chat.mutate({ message, threadId }, { onSuccess: showResult, onError: handleError });
  }

  function decide(index: number, approvedIds: string[]) {
    if (!threadId) return;
    resume.mutate(
      { threadId, approvedIds },
      {
        onSuccess: (result) => {
          setMessages((prev) =>
            prev.map((m, i) => (i === index ? { ...m, outcome: result.results } : m))
          );
          const failed = Object.values(result.results).filter((r) => !r.ok && !r.declined).length;
          if (failed) toast.warning(`${failed} change(s) failed`);
          else if (approvedIds.length) toast.success("Changes applied");
          showResult(result);
        },
        onError: handleError,
      }
    );
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="brand" size="sm">
          <SparklesIcon className="size-4" />
          Assistant
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-[460px]">
        <SheetHeader className="gap-0 border-b border-border p-5">
          <div className="flex items-center gap-3 pr-10">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient shadow-soft ring-1 ring-inset ring-white/20">
              <SparklesIcon className="size-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-base tracking-tight">Project assistant</SheetTitle>
              <SheetDescription className="text-xs">Asks before it changes anything.</SheetDescription>
            </div>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="New chat"
                title="New chat"
                onClick={reset}
                disabled={busy}
              >
                <RotateCcwIcon className="size-4" />
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="animate-fade-up space-y-5 pt-2">
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold tracking-tight text-foreground">How can I help with this board?</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ask about tasks, deadlines and decisions, or have me plan and update work. Every change is shown to
                  you first.
                </p>
              </div>
              <div className="space-y-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left text-sm text-foreground shadow-xs transition-all hover:-translate-y-px hover:border-primary/40 hover:shadow-soft"
                  >
                    {s}
                    <SendIcon className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={cn("flex gap-2.5", m.role === "user" ? "justify-end" : "justify-start")}>
              {m.role === "assistant" && (
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-gradient">
                  <SparklesIcon className="size-3.5 text-white" />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[85%] space-y-2.5 px-3.5 py-2.5 text-sm leading-relaxed",
                  m.role === "user"
                    ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground shadow-soft"
                    : "rounded-2xl rounded-tl-md border border-border bg-card text-foreground shadow-xs"
                )}
              >
                {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                {m.proposals && (
                  <Proposals
                    message={m}
                    busy={resume.isPending}
                    onDecide={(ids) => decide(i, ids)}
                  />
                )}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-gradient">
                <SparklesIcon className="size-3.5 animate-pulse text-white" />
              </div>
              <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3 shadow-xs">
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="border-t border-border bg-card/60 p-4"
        >
          <div className="flex items-end gap-2 rounded-2xl border border-input bg-card p-2 shadow-xs transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              maxLength={1500}
              disabled={awaitingIndex !== -1}
              placeholder={
                awaitingIndex !== -1 ? "Approve or decline the changes above first…" : "Ask or request a change…"
              }
              className="max-h-32 min-h-9 resize-none border-0 bg-transparent px-2 py-1.5 shadow-none hover:border-0 focus-visible:ring-0"
            />
            <Button
              type="submit"
              size="icon"
              variant="brand"
              className="shrink-0 rounded-xl"
              disabled={busy || !input.trim() || awaitingIndex !== -1}
              aria-label="Send"
            >
              <SendIcon className="size-4" />
            </Button>
          </div>
          <p className="mt-2 px-1 text-[11px] text-muted-foreground">Enter to send · Shift+Enter for a new line</p>
        </form>
      </SheetContent>
    </Sheet>
  );
}
