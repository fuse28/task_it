import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getOverview(userId: number) {
    const now = new Date();

    const [projects, assigned, recentComments] = await Promise.all([
      this.prisma.project.findMany({
        where: { team: { some: { id: userId } } },
        select: {
          id: true,
          name: true,
          section: {
            select: {
              stages: {
                select: { position: true, _count: { select: { tasks: true } } },
              },
            },
          },
        },
      }),
      this.prisma.task.findMany({
        where: { assignees: { some: { id: userId } } },
        orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { updatedAt: 'desc' }],
        take: 100,
        select: {
          id: true,
          title: true,
          dueDate: true,
          priority: true,
          stage: {
            select: {
              position: true,
              title: true,
              section: {
                select: {
                  title: true,
                  project: { select: { id: true, name: true } },
                  stages: { select: { position: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.comment.findMany({
        where: {
          task: { stage: { section: { project: { team: { some: { id: userId } } } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: { select: { id: true, name: true, email: true } },
          task: {
            select: {
              id: true,
              title: true,
              stage: {
                select: { section: { select: { project: { select: { name: true } } } } },
              },
            },
          },
        },
      }),
    ]);

    // A task counts as done when it sits in the last stage of a section with 2+ stages.
    const projectProgress = projects.map((project) => {
      let total = 0;
      let done = 0;
      for (const section of project.section) {
        const stages = section.stages;
        const lastPosition = Math.max(...stages.map((s) => s.position), 0);
        for (const stage of stages) {
          total += stage._count.tasks;
          if (stages.length > 1 && stage.position === lastPosition) {
            done += stage._count.tasks;
          }
        }
      }
      return { id: project.id, name: project.name, total, done };
    });

    const myTasks = assigned.map((task) => {
      const stages = task.stage.section.stages;
      const lastPosition = Math.max(...stages.map((s) => s.position), 0);
      const done = stages.length > 1 && task.stage.position === lastPosition;
      return {
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        done,
        projectId: task.stage.section.project.id,
        projectName: task.stage.section.project.name,
        sectionTitle: task.stage.section.title,
        stageTitle: task.stage.title,
      };
    });

    const open = myTasks.filter((t) => !t.done);
    const stats = {
      projects: projects.length,
      assignedOpen: open.length,
      overdue: open.filter((t) => t.dueDate && t.dueDate < now).length,
      dueThisWeek: open.filter(
        (t) =>
          t.dueDate && t.dueDate >= now && t.dueDate.getTime() - now.getTime() <= 7 * DAY_MS,
      ).length,
      completed: myTasks.length - open.length,
    };

    return {
      stats,
      myTasks: open.slice(0, 10),
      projectProgress,
      recentComments: recentComments.map((c) => ({
        id: c.id,
        content: c.content,
        createdAt: c.createdAt,
        author: c.author,
        taskId: c.task.id,
        taskTitle: c.task.title,
        projectName: c.task.stage.section.project.name,
      })),
    };
  }
}
