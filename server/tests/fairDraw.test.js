import test from 'node:test';
import assert from 'node:assert/strict';
import { runFairDraw, verifyAssignments, isSingleCycle } from '../src/services/fairDraw.js';
import { recoverFromDropout } from '../src/services/dropoutRecovery.js';
import { getSmartWishlistSuggestions } from '../src/services/smartWishlist.js';

test('FairDraw rejects fewer than 3 participants', () => {
  const res = runFairDraw(['a', 'b'], []);
  assert.equal(res.ok, false);
  assert.equal(res.code, 'TOO_FEW_PARTICIPANTS');
});

test('FairDraw produces valid bijection without self-assignment or exclusion violations', () => {
  const ids = ['alice', 'bob', 'carol', 'dave', 'eve', 'frank'];
  const exclusions = [
    { giverId: 'alice', receiverId: 'bob' },
    { giverId: 'bob', receiverId: 'alice' },
    { giverId: 'carol', receiverId: 'dave' },
    { giverId: 'dave', receiverId: 'carol' },
  ];

  for (let i = 0; i < 40; i++) {
    const res = runFairDraw(ids, exclusions, { preferSingleCycle: true });
    assert.equal(res.ok, true);
    const check = verifyAssignments(res.assignments, ids, exclusions);
    assert.equal(check.valid, true, check.reason);
    assert.equal(isSingleCycle(res.assignments), true);
  }
});

test('FairDraw detects impossible exclusion configurations', () => {
  const ids = ['a', 'b', 'c'];
  const exclusions = [
    { giverId: 'a', receiverId: 'b' },
    { giverId: 'a', receiverId: 'c' },
  ];
  const res = runFairDraw(ids, exclusions);
  assert.equal(res.ok, false);
  assert.equal(res.code, 'NO_ELIGIBLE_RECIPIENT');
});

test('FairDraw handles dense constrained graphs cleanly', () => {
  const ids = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const exclusions = [
    { giverId: 'p1', receiverId: 'p2' },
    { giverId: 'p1', receiverId: 'p3' },
    { giverId: 'p2', receiverId: 'p3' },
    { giverId: 'p2', receiverId: 'p4' },
    { giverId: 'p3', receiverId: 'p4' },
    { giverId: 'p3', receiverId: 'p5' },
  ];
  const res = runFairDraw(ids, exclusions);
  assert.equal(res.ok, true);
  assert.equal(verifyAssignments(res.assignments, ids, exclusions).valid, true);
});

test('Dropout Recovery uses minimal SPLICE_REPAIR when direct rewiring is legal', () => {
  const active = ['a', 'b', 'c', 'd', 'e'];
  const current = [
    { giverId: 'a', receiverId: 'b' },
    { giverId: 'b', receiverId: 'c' },
    { giverId: 'c', receiverId: 'd' },
    { giverId: 'd', receiverId: 'e' },
    { giverId: 'e', receiverId: 'a' },
  ];

  const rec = recoverFromDropout({
    activeParticipantIds: active,
    droppedParticipantId: 'c',
    currentAssignments: current,
    exclusions: [],
  });

  assert.equal(rec.ok, true);
  assert.equal(rec.strategy, 'SPLICE_REPAIR');
  assert.deepEqual(rec.affectedGiverIds, ['b']);
  assert.equal(rec.preservedCount, 3);
  const bPair = rec.assignments.find((p) => p.giverId === 'b');
  assert.equal(bPair.receiverId, 'd');
  assert.equal(verifyAssignments(rec.assignments, ['a', 'b', 'd', 'e'], []).valid, true);
});

test('Dropout Recovery uses SWAP_REPAIR when splice violates an exclusion rule', () => {
  const active = ['a', 'b', 'c', 'd', 'e'];
  const current = [
    { giverId: 'a', receiverId: 'b' },
    { giverId: 'b', receiverId: 'c' },
    { giverId: 'c', receiverId: 'd' },
    { giverId: 'd', receiverId: 'e' },
    { giverId: 'e', receiverId: 'a' },
  ];
  const exclusions = [{ giverId: 'b', receiverId: 'd' }]; // blocks direct splice b -> d

  const rec = recoverFromDropout({
    activeParticipantIds: active,
    droppedParticipantId: 'c',
    currentAssignments: current,
    exclusions,
  });

  assert.equal(rec.ok, true);
  assert.equal(rec.strategy, 'SWAP_REPAIR');
  assert.equal(rec.affectedGiverIds.length, 2);
  assert.equal(verifyAssignments(rec.assignments, ['a', 'b', 'd', 'e'], exclusions).valid, true);
});

test('Dropout Recovery blocks removal if fewer than 3 participants would remain', () => {
  const rec = recoverFromDropout({
    activeParticipantIds: ['a', 'b', 'c'],
    droppedParticipantId: 'c',
    currentAssignments: [
      { giverId: 'a', receiverId: 'b' },
      { giverId: 'b', receiverId: 'c' },
      { giverId: 'c', receiverId: 'a' },
    ],
  });
  assert.equal(rec.ok, false);
  assert.equal(rec.code, 'TOO_FEW_REMAINING');
});

test('Smart Wishlist strictly respects budget cap and filters by category', () => {
  const result = getSmartWishlistSuggestions({
    budget: 25,
    currency: 'USD',
    category: 'Home & Kitchen',
    limit: 10,
  });
  assert.ok(result.suggestions.length > 0);
  for (const item of result.suggestions) {
    assert.ok(item.estimatedPrice <= 25, `Expected ${item.estimatedPrice} <= 25`);
    assert.equal(item.category, 'Home & Kitchen');
  }
});
