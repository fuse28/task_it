"use client";

import Link from "next/link";
import MainLayout from "../../components/MainLayout";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { EmptyState } from "@/components/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { cn, slugify } from "@/lib/utils";
import { useDashboard } from "./hooks/useDashboard";
import { formatDue, isOverdue, priorityMeta } from "../projects/[projectName]/tasks/taskMeta";
import {
  AlertTriangleIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  FolderKanbanIcon,
  ListTodoIcon,
  MessageSquareIcon,
} from "lucide-react";

export default function Dashboard() {
  const isAuthenticated = useRequireAuth();
  const { data, isLoading, isError } = useDashboard(isAuthenticated);
  if (!isAuthenticated) return null;

  const stats = data?.stats;
  const boardHref = (projectName: string) => `/projects/${slugify(projectName)}/tasks`;

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader title="Dashboard" description="What needs your attention across projects" />

        {isError && (
          <p className="text-sm text-destructive">Could not load the dashboard. Try refreshing.</p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading || !stats ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[92px] rounded-xl" />
            ))
          ) : (
            <>
              <StatCard label="Open tasks" value={stats.assignedOpen} icon={ListTodoIcon} />
              <StatCard
                label="Overdue"
                value={stats.overdue}
                icon={AlertTriangleIcon}
                iconClassName={stats.overdue > 0 ? "bg-red-500/10 [&_svg]:text-red-500" : undefined}
              />
              <StatCard label="Due this week" value={stats.dueThisWeek} icon={CalendarClockIcon} />
              <StatCard label="Completed" value={stats.completed} icon={CheckCircle2Icon} />
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>My tasks</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : !data || data.myTasks.length === 0 ? (
                <EmptyState
                  icon={ListTodoIcon}
                  title="Nothing assigned to you"
                  description="Tasks assigned to you will show up here, soonest due first."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {data.myTasks.map((task) => {
                    const priority = priorityMeta(task.priority);
                    return (
                      <li key={task.id}>
                        <Link
                          href={boardHref(task.projectName)}
                          className="flex items-center gap-3 py-2.5 hover:bg-accent/40"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">
                              {task.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {task.projectName} · {task.sectionTitle} · {task.stageTitle}
                            </p>
                          </div>
                          {priority.id !== "none" && (
                            <span
                              className={cn(
                                "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium",
                                priority.className
                              )}
                            >
                              {priority.label}
                            </span>
                          )}
                          {task.dueDate && (
                            <span
                              className={cn(
                                "shrink-0 text-xs",
                                isOverdue(task.dueDate)
                                  ? "font-medium text-red-500"
                                  : "text-muted-foreground"
                              )}
                            >
                              {formatDue(task.dueDate)}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Project progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : !data || data.projectProgress.length === 0 ? (
                <EmptyState
                  icon={FolderKanbanIcon}
                  title="No projects yet"
                  description="Create a project to see progress here."
                />
              ) : (
                data.projectProgress.map((project) => {
                  const pct = project.total ? Math.round((project.done / project.total) * 100) : 0;
                  return (
                    <Link
                      key={project.id}
                      href={boardHref(project.name)}
                      className="block space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="truncate font-medium text-foreground">{project.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {project.done}/{project.total}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })
              )}
              <p className="text-[11px] text-muted-foreground">
                A task counts as done when it is in the last stage of its section.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent comments</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : !data || data.recentComments.length === 0 ? (
              <EmptyState
                icon={MessageSquareIcon}
                title="No comments yet"
                description="Discussion on tasks in your projects will appear here."
              />
            ) : (
              <ul className="space-y-3">
                {data.recentComments.map((comment) => (
                  <li key={comment.id} className="text-sm">
                    <p className="text-foreground">
                      <span className="font-medium">
                        {comment.author.name || comment.author.email}
                      </span>{" "}
                      <span className="text-muted-foreground">on</span> {comment.taskTitle}
                    </p>
                    <p className="line-clamp-2 text-muted-foreground">{comment.content}</p>
                    <p className="text-xs text-muted-foreground">
                      {comment.projectName} · {new Date(comment.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
