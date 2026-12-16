import { z } from 'zod';
import { TASK_PRIORITIES } from '../project/task/task.dto';

/**
 * LEARNING NOTE - actions are DATA.
 * The assistant never writes to the database itself. When it wants a change it describes it
 * as one of these typed actions. The user approves them in the UI, and only then does the
 * server execute them (see assistant-actions.service.ts). This schema is the contract
 * between "what the model proposes" and "what the server is willing to do".
 *
 * There is deliberately no delete action.
 */
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const ActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('create_task'),
    stageId: z.number().int(),
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    dueDate: isoDay.optional(),
  }),
  z.object({
    type: z.literal('update_task'),
    taskId: z.number().int(),
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    dueDate: isoDay.nullable().optional(),
    labels: z.array(z.string().max(30)).max(20).optional(),
    assigneeIds: z.array(z.number().int()).max(20).optional(),
  }),
  z.object({
    type: z.literal('move_task'),
    taskId: z.number().int(),
    stageId: z.number().int(),
  }),
  z.object({
    type: z.literal('add_comment'),
    taskId: z.number().int(),
    content: z.string().min(1).max(2000),
  }),
]);

export type Action = z.infer<typeof ActionSchema>;

/** What the UI receives: a readable summary plus the action to send back on approval. */
export interface ProposedAction {
  id: string;
  summary: string;
  action: Action;
}

export const ActionsPayloadSchema = z.array(ActionSchema).min(1).max(30);
