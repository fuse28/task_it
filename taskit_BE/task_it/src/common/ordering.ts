import { Prisma } from '../../../generated/prisma';

/**
 * Keeps the `position` columns of tasks (per stage), stages (per section) and sections
 * (per project) a gap-free 0..n-1 sequence, even when several people drag at once.
 *
 * Every change to an ordering runs in a transaction that first takes a Postgres advisory lock
 * on the parent (the stage, section or project). Concurrent changes to the same list then run
 * one after another instead of interleaving, which is what produced duplicate positions and
 * deadlocks before. Locks are taken in ascending id order, so two moves between the same two
 * stages can't deadlock each other either. They are released when the transaction ends.
 */
type Tx = Prisma.TransactionClient;
export type OrderedKind = 'task' | 'stage' | 'section';

const META = {
  task: { lockSpace: 1, table: 'Task', parent: 'stageId' },
  stage: { lockSpace: 2, table: 'Stage', parent: 'sectionId' },
  section: { lockSpace: 3, table: 'Section', parent: 'projectId' },
} as const;

const tableOf = (kind: OrderedKind) =>
  Prisma.raw(`"public"."${META[kind].table}"`);
const parentOf = (kind: OrderedKind) => Prisma.raw(`"${META[kind].parent}"`);

/** Locks the lists (by parent id) that this transaction is about to change. */
export async function lockLists(
  tx: Tx,
  kind: OrderedKind,
  parentIds: number[],
) {
  for (const id of [...new Set(parentIds)].sort((a, b) => a - b)) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${META[kind].lockSpace}::int, ${id}::int)`;
  }
}

/** Position for a new item at the end of a list. Call after lockLists. */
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
