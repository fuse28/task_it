/**
 * A stage counts as "done" when it is the last stage of a section that has 2+ stages.
 * Used by the dashboard and the assistant, so both agree on what is finished.
 */
export function isDoneStage(
  position: number,
  sectionStages: { position: number }[],
) {
  const last = Math.max(...sectionStages.map((s) => s.position), 0);
  return sectionStages.length > 1 && position === last;
}
