import { ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Keeps the `position` columns of tasks (per stage), stages (per section) and sections
 * (per project) a gap-free 0..n-1 sequence, even when several people drag at once.
 *
 * Every change to an ordering goes through changeOrder, so concurrent changes in one project
 * run one after another instead of interleaving, which is what produced duplicate positions
 * and deadlocks before.
 */
type Tx = Prisma.TransactionClient;
export type OrderedKind = 'task' | 'stage' | 'section';

const META = {
  task: { table: 'Task', parent: 'stageId' },
  stage: { table: 'Stage', parent: 'sectionId' },
  section: { table: 'Section', parent: 'projectId' },
} as const;

/** Advisory-lock namespace for "ordering of project N" (keys: this, projectId). */
const LOCK_SPACE = 4;

const tableOf = (kind: OrderedKind) =>
  Prisma.raw(`"public"."${META[kind].table}"`);
const parentOf = (kind: OrderedKind) => Prisma.raw(`"${META[kind].parent}"`);

/** Most ordering changes allowed to wait for one project at a time. */
const MAX_QUEUED = 100;
const queues = new Map<number, { tail: Promise<unknown>; size: number }>();

/**
 * Runs a change to any ordering in a project (tasks, stages or sections).
 *
 * Changes for one project run one at a time: first in an in-process queue, where waiting costs
 * no database connection (a burst of drags used to fill the pool with transactions blocked on
 * a lock, so other users' requests timed out), then inside a transaction holding one advisory
 * lock per project, which also covers a second server instance. A single lock per project
 * means there is no lock order to get wrong, so moves can't deadlock.
 */
export async function changeOrder<T>(
  prisma: PrismaService,
  projectId: number,
  change: (tx: Tx) => Promise<T>,
): Promise<T> {
  const queue = queues.get(projectId) ?? { tail: Promise.resolve(), size: 0 };
  if (queue.size >= MAX_QUEUED) {
    throw new ServiceUnavailableException(
      'Too many changes at once in this project. Please try again.',
    );
  }
  queue.size++;
  queues.set(projectId, queue);
  const run = queue.tail.then(() =>
    prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_SPACE}::int, ${projectId}::int)`;
        return change(tx);
      },
      { maxWait: 10_000, timeout: 15_000 },
    ),
  );
  queue.tail = run.catch(() => undefined);
  try {
    return await run;
  } finally {
    if (--queue.size === 0) queues.delete(projectId);
  }
}

/** Position for a new item at the end of a list. Call inside changeOrder. */
export async function nextPosition(
  tx: Tx,
  kind: OrderedKind,
  parentId: number,
) {
  const [row] = await tx.$queryRaw<{ next: number }[]>`
    SELECT COALESCE(MAX("position") + 1, 0)::int AS next
    FROM ${tableOf(kind)} WHERE ${parentOf(kind)} = ${parentId}`;
  return row.next;
}

/** Writes positions 0..n-1 in the given order, in one statement. */
export async function applyOrder(
  tx: Tx,
  kind: OrderedKind,
  orderedIds: number[],
) {
  if (orderedIds.length === 0) return;
  await tx.$executeRaw`
    UPDATE ${tableOf(kind)} t SET "position" = o.ord - 1
    FROM unnest(${orderedIds}::int[]) WITH ORDINALITY AS o(id, ord)
    WHERE t."id" = o.id AND t."position" <> o.ord - 1`;
}

/** Closes gaps (e.g. after a delete) while keeping the current order. */
export async function renumber(tx: Tx, kind: OrderedKind, parentId: number) {
  await tx.$executeRaw`
    UPDATE ${tableOf(kind)} t SET "position" = r.rn - 1
    FROM (
      SELECT "id", ROW_NUMBER() OVER (ORDER BY "position", "id") AS rn
      FROM ${tableOf(kind)} WHERE ${parentOf(kind)} = ${parentId}
    ) r
    WHERE t."id" = r."id" AND t."position" <> r.rn - 1`;
}

/** Ids of a list in order, with `movedId` (removed from wherever it was) inserted at `position`. */
export async function orderWith(
  tx: Tx,
  kind: OrderedKind,
  parentId: number,
  movedId: number,
  position: number,
) {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM ${tableOf(kind)}
    WHERE ${parentOf(kind)} = ${parentId} AND "id" <> ${movedId}
    ORDER BY "position", "id"`;
  const ids = rows.map((r) => r.id);
  const index = Math.max(0, Math.min(position, ids.length));
  ids.splice(index, 0, movedId);
  return { ids, index };
}
