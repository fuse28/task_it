import API from "@/lib/interceptor";

export interface DashboardTask {
  id: number;
  title: string;
  dueDate: string | null;
  priority: string;
  done: boolean;
  projectId: number;
  projectName: string;
  sectionTitle: string;
  stageTitle: string;
}

export interface DashboardOverview {
  stats: {
    projects: number;
    assignedOpen: number;
    overdue: number;
    dueThisWeek: number;
    completed: number;
  };
  myTasks: DashboardTask[];
  projectProgress: { id: number; name: string; total: number; done: number }[];
  recentComments: {
    id: number;
    content: string;
    createdAt: string;
    author: { id: number; name?: string; email: string };
    taskId: number;
    taskTitle: string;
    projectName: string;
  }[];
}

export async function getDashboard(): Promise<DashboardOverview> {
  const res = await API.get("/dashboard");
  return res.data;
}
