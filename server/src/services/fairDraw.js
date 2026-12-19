import crypto from 'node:crypto';

/**
 * Cryptographically uniform Fisher-Yates shuffle.
 */
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Build adjacency map of allowed recipients for each participant ID.
 * Exclusions are directional: { giverId, receiverId }.
 */
export function buildAllowedGraph(participantIds, exclusions = []) {
  const idSet = new Set(participantIds);
  const blocked = new Map();
  for (const id of participantIds) {
    blocked.set(id, new Set([id])); // Always prevent self-assignment
  }

  for (const rule of exclusions) {
    if (idSet.has(rule.giverId) && idSet.has(rule.receiverId)) {
      blocked.get(rule.giverId).add(rule.receiverId);
    }
  }

  const allowed = new Map();
  for (const id of participantIds) {
    const candidates = participantIds.filter((candidate) => !blocked.get(id).has(candidate));
    allowed.set(id, candidates);
  }
  return allowed;
}

/**
 * FairDraw Engine — Randomized Minimum-Remaining-Values (MRV) Backtracking Solver.
 *
 * Guarantees:
 * 1. Bijection (every active participant gives exactly once and receives exactly once).
 * 2. Zero self-assignments.
 * 3. Zero exclusion violations.
 * 4. Uniform randomness among valid candidates at every decision step.
 * 5. Optional forced/pinned pairs for minimal-disruption Dropout Recovery.
 */
export function runFairDraw(participantIds, exclusions = [], options = {}) {
  const uniqueIds = [...new Set(participantIds)];
  const { fixedAssignments = new Map(), preferSingleCycle = false, maxAttempts = 20 } = options;

  if (uniqueIds.length < 3) {
    return {
      ok: false,
      reason: 'At least 3 active participants are required for a fair Secret Santa draw.',
      code: 'TOO_FEW_PARTICIPANTS',
    };
  }

  const allowed = buildAllowedGraph(uniqueIds, exclusions);

  // Quick structural feasibility checks
  const inDegree = new Map(uniqueIds.map((id) => [id, 0]));
  for (const giver of uniqueIds) {
    const candidates = allowed.get(giver);
    if (candidates.length === 0) {
      return {
        ok: false,
        reason: 'One or more participants have no eligible recipients due to exclusion rules.',
        code: 'NO_ELIGIBLE_RECIPIENT',
        blockedParticipantId: giver,
      };
    }
    for (const receiver of candidates) {
      inDegree.set(receiver, inDegree.get(receiver) + 1);
    }
  }

  for (const [receiver, deg] of inDegree.entries()) {
    if (deg === 0) {
      return {
        ok: false,
        reason: 'One or more participants cannot be assigned to anyone due to exclusion rules.',
        code: 'UNREACHABLE_RECIPIENT',
        blockedParticipantId: receiver,
      };
    }
  }

  // Validate fixed assignments if supplied (e.g., from Dropout Recovery)
  const initialAssignment = new Map();
  const initialUsedReceivers = new Set();
  for (const [giver, receiver] of fixedAssignments.entries()) {
    if (!allowed.has(giver) || !allowed.get(giver).includes(receiver)) {
      return {
        ok: false,
        reason: 'Pinned assignment violates exclusion or self-assignment rules.',
        code: 'INVALID_FIXED_ASSIGNMENT',
      };
    }
    if (initialUsedReceivers.has(receiver)) {
      return {
        ok: false,
        reason: 'Duplicate receiver in pinned assignments.',
        code: 'DUPLICATE_FIXED_RECEIVER',
      };
    }
    initialAssignment.set(giver, receiver);
    initialUsedReceivers.add(receiver);
  }

  const attempts = preferSingleCycle ? maxAttempts : 1;
  let lastValid = null;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const assignment = new Map(initialAssignment);
    const usedReceivers = new Set(initialUsedReceivers);
    const stepLimit = { count: 0, max: 150000 };

    const solve = () => {
      if (assignment.size === uniqueIds.length) {
        return true;
      }

      if (++stepLimit.count > stepLimit.max) {
        return false;
      }

      // MRV heuristic: choose the unassigned giver with the fewest remaining valid receivers
      let chosenGiver = null;
      let chosenCandidates = null;

      for (const giver of uniqueIds) {
        if (assignment.has(giver)) continue;
        const available = allowed.get(giver).filter((r) => !usedReceivers.has(r));
        if (available.length === 0) return false;
        if (!chosenCandidates || available.length < chosenCandidates.length) {
          chosenGiver = giver;
          chosenCandidates = available;
          if (available.length === 1) break;
        }
      }

      const randomized = shuffle(chosenCandidates);
      for (const receiver of randomized) {
        // Optional quick check for premature short cycle if single cycle requested
        if (preferSingleCycle && assignment.size < uniqueIds.length - 1) {
          let cursor = receiver;
          let createsShortCycle = false;
          while (assignment.has(cursor)) {
            cursor = assignment.get(cursor);
            if (cursor === chosenGiver) {
              createsShortCycle = true;
              break;
            }
          }
          if (createsShortCycle) continue;
        }

        assignment.set(chosenGiver, receiver);
        usedReceivers.add(receiver);

        if (solve()) return true;

        assignment.delete(chosenGiver);
        usedReceivers.delete(receiver);
      }

      return false;
    };

    if (solve()) {
      const pairs = uniqueIds.map((giverId) => ({
        giverId,
        receiverId: assignment.get(giverId),
      }));

      // Verify invariants explicitly before returning
      const verification = verifyAssignments(pairs, uniqueIds, exclusions);
      if (!verification.valid) {
        continue;
      }

      lastValid = pairs;
      if (!preferSingleCycle || isSingleCycle(pairs)) {
        return {
          ok: true,
          assignments: pairs,
          metrics: {
            participantCount: uniqueIds.length,
            exclusionCount: exclusions.length,
            singleCycle: isSingleCycle(pairs),
            solverSteps: stepLimit.count,
          },
        };
      }
    }
  }

  if (lastValid) {
    return {
      ok: true,
      assignments: lastValid,
      metrics: {
        participantCount: uniqueIds.length,
        exclusionCount: exclusions.length,
        singleCycle: isSingleCycle(lastValid),
      },
    };
  }

  return {
    ok: false,
    reason: 'No valid Secret Santa assignment exists with the current exclusion rules. Please relax one or more exclusions.',
    code: 'UNSATISFIABLE_EXCLUSIONS',
  };
}

/**
 * Check whether an assignment graph forms one single cycle through all participants.
 */
export function isSingleCycle(pairs) {
  if (!pairs.length) return false;
  const map = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
  const start = pairs[0].giverId;
  let curr = start;
  const visited = new Set();

  while (!visited.has(curr)) {
    visited.add(curr);
    curr = map.get(curr);
    if (!curr) return false;
  }
  return curr === start && visited.size === pairs.length;
}

/**
 * Independent verifier to guard against bugs or tampered data.
 */
export function verifyAssignments(pairs, participantIds, exclusions = []) {
  const expectedSet = new Set(participantIds);
  if (pairs.length !== expectedSet.size) {
    return { valid: false, reason: 'Assignment count does not match active participant count.' };
  }

  const givers = new Set();
  const receivers = new Set();
  const excludedPairs = new Set(exclusions.map((e) => `${e.giverId}->${e.receiverId}`));

  for (const { giverId, receiverId } of pairs) {
    if (!expectedSet.has(giverId) || !expectedSet.has(receiverId)) {
      return { valid: false, reason: 'Assignment references an inactive or unknown participant.' };
    }
    if (giverId === receiverId) {
      return { valid: false, reason: 'Self-assignment detected.' };
    }
    if (givers.has(giverId)) {
      return { valid: false, reason: 'Duplicate giver detected.' };
    }
    if (receivers.has(receiverId)) {
      return { valid: false, reason: 'Duplicate receiver detected.' };
    }
    if (excludedPairs.has(`${giverId}->${receiverId}`)) {
      return { valid: false, reason: 'Exclusion rule violation detected.' };
    }
    givers.add(giverId);
    receivers.add(receiverId);
  }

  return { valid: true };
}
