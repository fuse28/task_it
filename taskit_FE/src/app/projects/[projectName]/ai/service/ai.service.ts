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

/** A change the assistant wants to make. Shown to the user; approval sends back only the id. */
export interface ProposedAction {
  id: string;
  summary: string;
}

export interface ProposalResult {
  ok: boolean;
  declined: boolean;
  message: string;
}

export type ChatResult =
  | { threadId: string; status: "done"; reply: string }
  | { threadId: string; status: "awaiting_approval"; reply: string; proposals: ProposedAction[] };

export type ResumeResult = ChatResult & { results: Record<string, ProposalResult> };

/** Send a message. The server keeps the conversation; we only send the new message + thread id. */
export async function sendChat(
  projectId: number,
  message: string,
  threadId?: string
): Promise<ChatResult> {
  const res = await API.post(
    `/ai/projects/${projectId}/chat`,
    { message, threadId },
    { timeout: AI_TIMEOUT_MS }
  );
  return res.data;
}

/** Answer a paused run: approve some changes (the rest are declined) and let it continue. */
export async function resumeChat(
  projectId: number,
  threadId: string,
  approvedIds: string[]
): Promise<ResumeResult> {
  const res = await API.post(
    `/ai/projects/${projectId}/chat/resume`,
    { threadId, approvedIds },
    { timeout: AI_TIMEOUT_MS }
  );
  return res.data;
}
