import { runFairDraw, buildAllowedGraph, verifyAssignments } from './fairDraw.js';

/**
 * Dropout Recovery Engine.
 *
 * Safely handles a participant dropping out AFTER the draw has already happened,
 * minimizing disruption to everyone else's secret assignment (and preserving gift
 * purchases already in progress whenever possible).
 *
 * Strategy 1 (Minimal Disruption — Splice Repair):
 *   Suppose Giver A -> Dropped X -> Receiver B.
 *   We simply rewire A -> B if allowed (A !== B and A is not excluded from B).
 *   Zero other participants are affected! Only A gets notified to check their updated draw.
 *
 * Strategy 2 (Two-Step Swap Repair):
 *   If A -> B violates self-assignment (A === B, i.e., a 2-cycle) or an exclusion rule,
 *   we search for one single active edge C -> D such that A -> D and C -> B are both valid.
 *   Only A and C change recipients; everyone else keeps their original assignment.
 *
 * Strategy 3 (Full FairDraw Re-solve):
 *   If neither minimal repair is satisfiable due to tight exclusions, we run FairDraw
 *   across all remaining active participants to guarantee a valid, fair outcome.
 */
export function recoverFromDropout({
  activeParticipantIds,
  droppedParticipantId,
  currentAssignments,
  exclusions = [],
}) {
  const remainingIds = activeParticipantIds.filter((id) => id !== droppedParticipantId);

  if (remainingIds.length < 3) {
    return {
      ok: false,
      code: 'TOO_FEW_REMAINING',
      reason: 'Removing this participant leaves fewer than 3 active participants. Add a replacement or cancel the draw.',
    };
  }

  const remainingSet = new Set(remainingIds);
  const filteredExclusions = exclusions.filter(
    (e) => remainingSet.has(e.giverId) && remainingSet.has(e.receiverId)
  );
  const allowed = buildAllowedGraph(remainingIds, filteredExclusions);

  const incoming = currentAssignments.find((a) => a.receiverId === droppedParticipantId);
  const outgoing = currentAssignments.find((a) => a.giverId === droppedParticipantId);

  if (!incoming || !outgoing) {
    // Assignments were somehow missing the dropped person; do a clean re-draw
    const redrawn = runFairDraw(remainingIds, filteredExclusions);
    if (!redrawn.ok) return redrawn;
    return {
      ok: true,
      strategy: 'FULL_REDRAW',
      affectedGiverIds: remainingIds,
      preservedCount: 0,
      assignments: redrawn.assignments,
      summary: 'Assignments were regenerated across all remaining participants.',
    };
  }

  const giverA = incoming.giverId;
  const receiverB = outgoing.receiverId;

  const unchanged = currentAssignments.filter(
    (a) => a.giverId !== droppedParticipantId && a.receiverId !== droppedParticipantId
  );

  // Strategy 1: Direct splice A -> B (only 1 giver affected!)
  if (allowed.get(giverA)?.includes(receiverB)) {
    const spliced = [...unchanged, { giverId: giverA, receiverId: receiverB }];
    const check = verifyAssignments(spliced, remainingIds, filteredExclusions);
    if (check.valid) {
      return {
        ok: true,
        strategy: 'SPLICE_REPAIR',
        affectedGiverIds: [giverA],
        preservedCount: unchanged.length,
        assignments: spliced,
        summary: `Only 1 participant's assignment was safely updated; ${unchanged.length} secret assignments remain completely unchanged.`,
      };
    }
  }

  // Strategy 2: Two-edge swap repair (only 2 givers affected!)
  for (const edge of unchanged) {
    const giverC = edge.giverId;
    const receiverD = edge.receiverId;

    if (
      allowed.get(giverA)?.includes(receiverD) &&
      allowed.get(giverC)?.includes(receiverB)
    ) {
      const swapped = unchanged
        .filter((e) => e.giverId !== giverC)
        .concat([
          { giverId: giverA, receiverId: receiverD },
          { giverId: giverC, receiverId: receiverB },
        ]);

      const check = verifyAssignments(swapped, remainingIds, filteredExclusions);
      if (check.valid) {
        return {
          ok: true,
          strategy: 'SWAP_REPAIR',
          affectedGiverIds: [giverA, giverC],
          preservedCount: unchanged.length - 1,
          assignments: swapped,
          summary: `Only 2 participants' assignments were safely swapped to preserve exclusion rules; ${unchanged.length - 1} secret assignments remain unchanged.`,
        };
      }
    }
  }

  // Strategy 3: Full FairDraw re-solve
  const redrawn = runFairDraw(remainingIds, filteredExclusions);
  if (!redrawn.ok) {
    return redrawn;
  }

  const prevMap = new Map(currentAssignments.map((a) => [a.giverId, a.receiverId]));
  const affectedGiverIds = redrawn.assignments
    .filter((a) => prevMap.get(a.giverId) !== a.receiverId)
    .map((a) => a.giverId);

  return {
    ok: true,
    strategy: 'FULL_REDRAW',
    affectedGiverIds,
    preservedCount: remainingIds.length - affectedGiverIds.length,
    assignments: redrawn.assignments,
    summary: `Because of tight exclusion rules, the FairDraw Engine safely re-balanced ${affectedGiverIds.length} assignments while preserving ${remainingIds.length - affectedGiverIds.length}.`,
  };
}
