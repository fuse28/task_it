import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { userSelect } from '../common/selects';
import { isDoneStage } from '../common/stage';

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
        where: {
          assignees: { some: { id: userId } },
          // Only projects they're still on (a removed member must not keep seeing titles).
          stage: { section: { project: { team: { some: { id: userId } } } } },
        },
        orderBy: [
          { dueDate: { sort: 'asc', nulls: 'last' } },
          { updatedAt: 'desc' },
        ],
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
          task: {
            stage: { section: { project: { team: { some: { id: userId } } } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: { select: userSelect },
          task: {
            select: {
              id: true,
              title: true,
              stage: {
                select: {
                  section: { select: { project: { select: { name: true } } } },
                },
              },
            },
          },
        },
      }),
    ]);

    const projectProgress = projects.map((project) => {
      let total = 0;
      let done = 0;
      for (const section of project.section) {
        for (const stage of section.stages) {
          total += stage._count.tasks;
          if (isDoneStage(stage.position, section.stages))
            done += stage._count.tasks;
        }
      }
      return { id: project.id, name: project.name, total, done };
    });

    const myTasks = assigned.map((task) => {
      const done = isDoneStage(task.stage.position, task.stage.section.stages);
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
          t.dueDate &&
          t.dueDate >= now &&
          t.dueDate.getTime() - now.getTime() <= 7 * DAY_MS,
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
