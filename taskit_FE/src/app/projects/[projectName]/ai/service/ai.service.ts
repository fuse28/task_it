import API from "@/lib/interceptor";

export interface PlannedTask {
  title: string;
  description: string;
  priority: string;
  stageId: number;
  stageTitle: string;
  sectionTitle: string;
}

export interface TaskPlan {
  summary: string;
  tasks: PlannedTask[];
}

// AI calls can take a while (the model may think first), so allow a longer timeout.
const AI_TIMEOUT_MS = 120_000;

export async function planTasks(projectId: number, goal: string): Promise<TaskPlan> {
  const res = await API.post(
    `/ai/projects/${projectId}/plan-tasks`,
    { goal },
    { timeout: AI_TIMEOUT_MS }
  );
  return res.data;
}

export async function applyPlan(
  projectId: number,
  tasks: Pick<PlannedTask, "title" | "description" | "priority" | "stageId">[]
): Promise<{ created: { id: number; title: string }[] }> {
  // Send only what the API accepts; display-only fields (stage/section titles) are dropped.
  const payload = tasks.map(({ title, description, priority, stageId }) => ({
    title,
    description,
    priority,
    stageId,
  }));
  const res = await API.post(`/ai/projects/${projectId}/apply-plan`, { tasks: payload });
  return res.data;
}
