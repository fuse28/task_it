"use client";

import Link from "next/link";
import MainLayout from "../../components/MainLayout";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn, slugify } from "@/lib/utils";
import { gradientFor, initialsOf } from "@/lib/visual";
import { useDashboard } from "./hooks/useDashboard";
import { formatDue, isOverdue, priorityMeta } from "../projects/[projectName]/tasks/taskMeta";
import {
  AlertTriangleIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  FolderKanbanIcon,
  ListTodoIcon,
  MessageSquareIcon,
} from "lucide-react";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

const PRIORITY_DOT: Record<string, string> = {
  low: "bg-info",
  medium: "bg-warning",
  high: "bg-orange-500",
  urgent: "bg-destructive",
};

function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Dashboard() {
  const isAuthenticated = useRequireAuth();
  const { data, isLoading, isError, error, refetch, isRefetching } = useDashboard(isAuthenticated);
  const { data: user } = useCurrentUser();
  if (!isAuthenticated) return null;

  const stats = data?.stats;
  const boardHref = (projectName: string) => `/projects/${slugify(projectName)}/tasks`;
  const firstName = (user?.name || user?.email || "").split(/[\s@]/)[0];
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <MainLayout>
      <div className="space-y-8">
        <PageHeader
          eyebrow={today}
          title={firstName ? `${greeting()}, ${firstName}` : greeting()}
          description={
            stats
              ? stats.overdue > 0
                ? `You have ${stats.overdue} overdue ${stats.overdue === 1 ? "task" : "tasks"} to look at first.`
                : stats.assignedOpen > 0
                  ? `${stats.assignedOpen} open ${stats.assignedOpen === 1 ? "task is" : "tasks are"} assigned to you. Nothing is overdue.`
                  : "You're all caught up."
              : "Here's what needs your attention across projects."
          }
        />

        {isError && !data && (
          <ErrorState error={error} title="Couldn't load your dashboard" onRetry={() => refetch()} retrying={isRefetching} />
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {isLoading || !stats ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[110px] rounded-2xl sm:h-[96px]" />)
          ) : (
            <>
              <StatCard label="Open tasks" value={stats.assignedOpen} icon={ListTodoIcon} tone="primary" hint="Assigned to you" />
              <StatCard
                label="Overdue"
                value={stats.overdue}
                icon={AlertTriangleIcon}
                tone={stats.overdue > 0 ? "danger" : "success"}
                hint={stats.overdue > 0 ? "Needs attention" : "All on track"}
              />
              <StatCard label="Due this week" value={stats.dueThisWeek} icon={CalendarClockIcon} tone="warning" hint="Next 7 days" />
              <StatCard label="Completed" value={stats.completed} icon={CheckCircle2Icon} tone="success" hint="In the last stage" />
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* My tasks */}
          <Card className="gap-0 py-0 xl:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border px-6 py-4">
              <CardTitle className="text-[15px] tracking-tight">My tasks</CardTitle>
              {data && data.myTasks.length > 0 && (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  {data.myTasks.length}
                </span>
              )}
            </CardHeader>
            <CardContent className="p-2">
              {isLoading ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : !data || data.myTasks.length === 0 ? (
                <EmptyState
                  className="m-4 border-0 bg-transparent py-10"
                  icon={ListTodoIcon}
                  title="Nothing assigned to you"
                  description="Tasks assigned to you will show up here, soonest due first."
                />
              ) : (
                <ul>
                  {data.myTasks.map((task) => {
                    const priority = priorityMeta(task.priority);
                    const overdue = isOverdue(task.dueDate);
                    return (
                      <li key={task.id}>
                        <Link
                          href={boardHref(task.projectName)}
                          className="group flex items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-accent/60"
                        >
                          <span
                            className={cn("size-2 shrink-0 rounded-full", PRIORITY_DOT[task.priority] ?? "bg-border")}
                            title={priority.label}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {task.projectName} <span className="mx-1 opacity-50">/</span> {task.stageTitle}
                            </p>
                          </div>
                          {task.dueDate && (
                            <span
                              className={cn(
                                "shrink-0 rounded-md px-2 py-1 text-xs font-medium",
                                overdue ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"
                              )}
                            >
                              {overdue ? "Overdue · " : ""}
                              {formatDue(task.dueDate)}
                            </span>
                          )}
                          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Project progress */}
          <Card className="gap-0 py-0">
            <CardHeader className="border-b border-border px-6 py-4">
              <CardTitle className="text-[15px] tracking-tight">Project progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 p-6">
              {isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : !data || data.projectProgress.length === 0 ? (
                <EmptyState
                  className="border-0 bg-transparent py-6"
                  icon={FolderKanbanIcon}
                  title="No projects yet"
                  description="Create a project to see progress here."
                />
              ) : (
                <>
                  {data.projectProgress.map((project) => {
                    const pct = project.total ? Math.round((project.done / project.total) * 100) : 0;
                    return (
                      <Link key={project.id} href={boardHref(project.name)} className="group block space-y-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white"
                            style={{ backgroundImage: gradientFor(project.name) }}
                          >
                            {initialsOf(project.name)}
                          </div>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground group-hover:text-primary">
                            {project.name}
                          </span>
                          <span className="text-sm font-semibold tabular-nums text-foreground">{pct}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-brand-gradient transition-[width] duration-700"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {project.done} of {project.total} tasks done
                        </p>
                      </Link>
                    );
                  })}
                  <p className="border-t border-border pt-4 text-[11px] leading-relaxed text-muted-foreground">
                    A task counts as done when it is in the last stage of its section.
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent comments */}
        <Card className="gap-0 py-0">
          <CardHeader className="border-b border-border px-6 py-4">
            <CardTitle className="text-[15px] tracking-tight">Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : !data || data.recentComments.length === 0 ? (
              <EmptyState
                className="border-0 bg-transparent py-6"
                icon={MessageSquareIcon}
                title="No comments yet"
                description="Discussion on tasks in your projects will appear here."
              />
            ) : (
              <ul className="space-y-5">
                {data.recentComments.map((comment) => {
                  const who = comment.author.name || comment.author.email;
                  return (
                    <li key={comment.id} className="flex gap-3">
                      <div
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                        style={{ backgroundImage: gradientFor(comment.author.email) }}
                      >
                        {initialsOf(who)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-foreground">
                          <span className="font-medium">{who}</span>{" "}
                          <span className="text-muted-foreground">commented on</span>{" "}
                          <span className="font-medium">{comment.taskTitle}</span>
                        </p>
                        <p className="mt-1 line-clamp-2 rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                          {comment.content}
                        </p>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {comment.projectName} · {timeAgo(comment.createdAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
