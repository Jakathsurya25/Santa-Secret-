import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATA_PROVIDER = 'memory';
process.env.AUTH_PROVIDER = 'local';
process.env.JWT_SECRET = 'test-secret-key-for-api-tests-only';

const { createApp } = await import('../src/app.js');
const { memoryRepo } = await import('../src/db/memory.js');

let server;
let baseUrl;

before(() => {
  const app = createApp();
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

after(() => {
  server?.close();
});

beforeEach(() => {
  memoryRepo.reset();
});

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Full end-to-end Secret Santa flow enforces secrecy, exclusions, wishlists, and dropout recovery', async () => {
  // 1. Health check
  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  // 2. Register 5 users
  const users = [];
  for (const name of ['Alice Host', 'Bob Guest', 'Carol Guest', 'Dave Guest', 'Eve Guest']) {
    const email = `${name.split(' ')[0].toLowerCase()}@example.com`;
    const r = await api('/auth/register', {
      method: 'POST',
      body: { name, email, password: 'StrongPassword123' },
    });
    assert.equal(r.status, 201);
    assert.ok(r.data.token);
    assert.equal(r.data.user.passwordHash, undefined);
    users.push({ ...r.data.user, token: r.data.token });
  }

  const [alice, bob, carol, dave, eve] = users;

  // 3. Reject unauthenticated access to private routes
  const unauth = await api('/events');
  assert.equal(unauth.status, 401);

  // 4. Alice creates an event
  const created = await api('/events', {
    method: 'POST',
    token: alice.token,
    body: {
      title: 'Winter Hearth Exchange',
      description: 'Cozy annual gift swap.',
      budget: 30,
      currency: 'USD',
      exchangeDate: '2026-12-24',
      location: 'Cabin Fireplace',
    },
  });
  assert.equal(created.status, 201);
  const eventId = created.data.event.id;
  const inviteCode = created.data.event.inviteCode;
  assert.ok(inviteCode);

  // 5. Non-member cannot view private event
  const blocked = await api(`/events/${eventId}`, { token: bob.token });
  assert.equal(blocked.status, 403);

  // 6. Bob, Carol, Dave, Eve join using invite code
  for (const member of [bob, carol, dave, eve]) {
    const j = await api('/events/join', {
      method: 'POST',
      token: member.token,
      body: { inviteCode },
    });
    assert.equal(j.status, 201);
  }

  // 7. Fetch event participants & add mutual exclusion between Alice and Bob
  const detail = await api(`/events/${eventId}`, { token: alice.token });
  assert.equal(detail.data.event.counts.activeParticipants, 5);

  const pAlice = detail.data.event.participants.find((p) => p.name === 'Alice Host');
  const pBob = detail.data.event.participants.find((p) => p.name === 'Bob Guest');
  const pDave = detail.data.event.participants.find((p) => p.name === 'Dave Guest');
  const pEve = detail.data.event.participants.find((p) => p.name === 'Eve Guest');

  const excl = await api(`/events/${eventId}/exclusions`, {
    method: 'POST',
    token: alice.token,
    body: { giverId: pAlice.participantId, receiverId: pBob.participantId, mutual: true, reason: 'Household' },
  });
  assert.equal(excl.status, 201);

  // 8. Non-host cannot trigger draw
  const nonHostDraw = await api(`/events/${eventId}/draw`, { method: 'POST', token: bob.token });
  assert.equal(nonHostDraw.status, 403);

  // 9. Smart wishlist suggestions respect event budget
  const smart = await api(`/wishlists/suggestions?eventId=${eventId}`, { token: carol.token });
  assert.equal(smart.status, 200);
  assert.ok(smart.data.suggestions.length > 0);
  assert.ok(smart.data.suggestions.every((s) => s.estimatedPrice <= 30));

  // 10. Each user adds a wishlist item
  for (const member of users) {
    const w = await api(`/wishlists/event/${eventId}`, {
      method: 'POST',
      token: member.token,
      body: {
        title: `${member.name} Gift Wish`,
        estimatedPrice: 20,
        priority: 'high',
      },
    });
    assert.equal(w.status, 201);
  }

  // 11. Host checks feasibility and runs FairDraw
  const feasible = await api(`/events/${eventId}/draw-feasibility`, { token: alice.token });
  assert.equal(feasible.status, 200);
  assert.equal(feasible.data.feasible, true);

  const draw = await api(`/events/${eventId}/draw`, { method: 'POST', token: alice.token });
  assert.equal(draw.status, 200);
  // Ensure NO assignments are leaked in draw response
  assert.equal(draw.data.assignments, undefined);

  // 12. Duplicate draw is strictly prevented
  const dupDraw = await api(`/events/${eventId}/draw`, { method: 'POST', token: alice.token });
  assert.equal(dupDraw.status, 409);

  // 13. Each participant retrieves ONLY their own private assignment
  const assignedPairs = new Map();
  for (const member of users) {
    const mine = await api(`/events/${eventId}/my-assignment`, { token: member.token });
    assert.equal(mine.status, 200);
    assert.equal(mine.data.status, 'assigned');
    assert.ok(mine.data.assignment.recipient.name !== member.name, 'Self-assignment forbidden');
    assert.equal(mine.data.assignment.recipient.wishlist.length, 1);
    assignedPairs.set(member.name, mine.data.assignment.recipient.name);
  }

  // Verify exclusion respected
  assert.notEqual(assignedPairs.get('Alice Host'), 'Bob Guest');
  assert.notEqual(assignedPairs.get('Bob Guest'), 'Alice Host');
  // Verify uniqueness
  assert.equal(new Set(assignedPairs.values()).size, 5);

  // 14. Dropout Recovery when Dave drops out (4 active remain -> valid!)
  const dropout = await api(`/events/${eventId}/participants/${pDave.participantId}/dropout`, {
    method: 'POST',
    token: alice.token,
  });
  assert.equal(dropout.status, 200);
  assert.ok(['SPLICE_REPAIR', 'SWAP_REPAIR', 'FULL_REDRAW'].includes(dropout.data.recovery.strategy));
  assert.equal(dropout.data.assignments, undefined);

  // Dropped user can no longer view assignment
  const droppedMine = await api(`/events/${eventId}/my-assignment`, { token: dave.token });
  assert.equal(droppedMine.status, 403);

  // Remaining 4 form a valid exclusion-respecting assignment!
  const afterPairs = new Map();
  for (const member of [alice, bob, carol, eve]) {
    const mine = await api(`/events/${eventId}/my-assignment`, { token: member.token });
    assert.equal(mine.status, 200);
    assert.notEqual(mine.data.assignment.recipient.name, 'Dave Guest');
    assert.notEqual(mine.data.assignment.recipient.name, member.name);
    afterPairs.set(member.name, mine.data.assignment.recipient.name);
  }
  assert.equal(new Set(afterPairs.values()).size, 4);
  assert.notEqual(afterPairs.get('Alice Host'), 'Bob Guest');
  assert.notEqual(afterPairs.get('Bob Guest'), 'Alice Host');

  // 15. Dropping Eve leaves 3 people with mutual exclusion Alice <-> Bob (mathematically impossible -> 409!)
  const impossibleDropout = await api(`/events/${eventId}/participants/${pEve.participantId}/dropout`, {
    method: 'POST',
    token: alice.token,
  });
  assert.equal(impossibleDropout.status, 409);
});
