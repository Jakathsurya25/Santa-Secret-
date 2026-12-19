import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.DATA_PROVIDER = 'memory';
process.env.AUTH_PROVIDER = 'local';
process.env.JWT_SECRET = 'test-secret-key-for-security-suite-only';
process.env.COGNITO_USER_POOL_ID = 'us-east-1_TestPool1';
process.env.COGNITO_CLIENT_ID = 'test-client-id-123';
process.env.AWS_REGION = 'us-east-1';

const { env } = await import('../src/config/env.js');
const { createApp } = await import('../src/app.js');
const { memoryRepo } = await import('../src/db/memory.js');
const {
  __setCognitoVerifierForTests,
  __setCognitoClientForTests,
} = await import('../src/services/authService.js');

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
  env.authProvider = 'local';
  __setCognitoVerifierForTests(null);
  __setCognitoClientForTests(null);
  memoryRepo.reset();
});

async function api(path, { method = 'GET', body, rawBody, token, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(rawBody !== undefined ? { body: rawBody } : body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  return { status: res.status, data };
}

test('Auth: valid login, wrong password, unknown user, invalid/expired/tampered JWTs', async () => {
  const reg = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Clara Test', email: 'clara@test.local', password: 'Password123!' },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.passwordHash, undefined);

  // Valid login
  const goodLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'clara@test.local', password: 'Password123!' },
  });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.data.token);

  // Invalid password
  const badPass = await api('/auth/login', {
    method: 'POST',
    body: { email: 'clara@test.local', password: 'WrongPassword' },
  });
  assert.equal(badPass.status, 401);

  // Unknown email
  const badEmail = await api('/auth/login', {
    method: 'POST',
    body: { email: 'nobody@test.local', password: 'Password123!' },
  });
  assert.equal(badEmail.status, 401);

  // Missing token
  assert.equal((await api('/auth/me')).status, 401);

  // Garbage JWT
  assert.equal((await api('/auth/me', { token: 'not.a.jwt' })).status, 401);

  // Tampered signature JWT
  const tampered = jwt.sign({ sub: reg.data.user.id }, 'wrong-signing-secret', { expiresIn: '1h' });
  assert.equal((await api('/auth/me', { token: tampered })).status, 401);

  // Expired JWT
  const expired = jwt.sign({ sub: reg.data.user.id }, env.jwtSecret, { expiresIn: '-10s' });
  assert.equal((await api('/auth/me', { token: expired })).status, 401);

  // Valid JWT works
  const me = await api('/auth/me', { token: goodLogin.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, 'clara@test.local');
});

test('Security: malformed JSON returns 400 and duplicate join is idempotent', async () => {
  const malformed = await api('/auth/login', { method: 'POST', rawBody: '{invalid-json' });
  assert.equal(malformed.status, 400);

  const u1 = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Host User', email: 'host@sec.local', password: 'Password123!' },
  });
  const u2 = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Guest User', email: 'guest@sec.local', password: 'Password123!' },
  });

  const ev = await api('/events', {
    method: 'POST',
    token: u1.data.token,
    body: {
      title: 'Security Check Swap',
      budget: 40,
      currency: 'EUR',
      exchangeDate: '2026-12-25',
    },
  });
  assert.equal(ev.status, 201);

  const firstJoin = await api('/events/join', {
    method: 'POST',
    token: u2.data.token,
    body: { inviteCode: ev.data.event.inviteCode },
  });
  assert.equal(firstJoin.status, 201);
  assert.equal(firstJoin.data.alreadyJoined, false);

  const dupJoin = await api('/events/join', {
    method: 'POST',
    token: u2.data.token,
    body: { inviteCode: ev.data.event.inviteCode },
  });
  assert.equal(dupJoin.status, 200);
  assert.equal(dupJoin.data.alreadyJoined, true);
});

test('Privacy & IDOR: unauthorized edits, wishlists, dropout, and invalid wishlist budget', async () => {
  const regUsers = [];
  for (const name of ['Host One', 'Member Two', 'Member Three', 'Member Four', 'Outsider Five']) {
    const r = await api('/auth/register', {
      method: 'POST',
      body: { name, email: `${name.replace(/\s+/g, '.').toLowerCase()}@idor.local`, password: 'Password123!' },
    });
    regUsers.push({ ...r.data.user, token: r.data.token });
  }
  const [host, m2, m3, m4, outsider] = regUsers;

  const evRes = await api('/events', {
    method: 'POST',
    token: host.token,
    body: { title: 'IDOR Test Event', budget: 2500, currency: 'INR', exchangeDate: '2026-12-25' },
  });
  const eventId = evRes.data.event.id;
  const code = evRes.data.event.inviteCode;

  for (const m of [m2, m3, m4]) {
    await api('/events/join', { method: 'POST', token: m.token, body: { inviteCode: code } });
  }

  // Outsider cannot read, edit, delete, or list suggestions for this event
  assert.equal((await api(`/events/${eventId}`, { token: outsider.token })).status, 403);
  assert.equal((await api(`/events/${eventId}`, { method: 'PUT', token: outsider.token, body: { title: 'Hacked' } })).status, 403);
  assert.equal((await api(`/events/${eventId}`, { method: 'DELETE', token: outsider.token })).status, 403);
  assert.equal((await api(`/wishlists/suggestions?eventId=${eventId}`, { token: outsider.token })).status, 403);

  // Member cannot edit or delete host event
  assert.equal((await api(`/events/${eventId}`, { method: 'PUT', token: m2.token, body: { title: 'Nope' } })).status, 403);
  assert.equal((await api(`/events/${eventId}`, { method: 'DELETE', token: m2.token })).status, 403);

  // Invalid custom wishlist budget rejected
  assert.equal((await api('/wishlists/suggestions?budget=-10', { token: host.token })).status, 400);

  // Currency filtering respects INR budget
  const inrIdeas = await api(`/wishlists/suggestions?eventId=${eventId}`, { token: m2.token });
  assert.equal(inrIdeas.status, 200);
  assert.equal(inrIdeas.data.currency, 'INR');
  assert.ok(inrIdeas.data.suggestions.length > 0);
  assert.ok(inrIdeas.data.suggestions.every((s) => s.estimatedPrice <= 2500));

  // Add private wishlist items for m2 and m3
  const w2 = await api(`/wishlists/event/${eventId}`, {
    method: 'POST',
    token: m2.token,
    body: { title: 'M2 Private Wish', estimatedPrice: 1200 },
  });
  assert.equal(w2.status, 201);

  // m3 cannot edit/delete m2's wishlist item
  assert.equal((await api(`/wishlists/${w2.data.item.id}`, { method: 'PUT', token: m3.token, body: { title: 'Hijack' } })).status, 403);
  assert.equal((await api(`/wishlists/${w2.data.item.id}`, { method: 'DELETE', token: m3.token })).status, 403);

  // Pre-draw: m3 cannot view m2's wishlist
  const detail = await api(`/events/${eventId}`, { token: host.token });
  const pM2 = detail.data.event.participants.find((p) => p.name === 'Member Two');
  const pM3 = detail.data.event.participants.find((p) => p.name === 'Member Three');
  assert.equal((await api(`/wishlists/event/${eventId}/participant/${pM2.participantId}`, { token: m3.token })).status, 403);

  // Run draw
  const draw = await api(`/events/${eventId}/draw`, { method: 'POST', token: host.token });
  assert.equal(draw.status, 200);

  // Unauthorized dropout recovery: m3 cannot mark m2 as dropped
  assert.equal(
    (await api(`/events/${eventId}/participants/${pM2.participantId}/dropout`, { method: 'POST', token: m3.token })).status,
    403
  );

  // Post-draw: non-assigned user cannot read someone else's wishlist
  const m3Mine = await api(`/events/${eventId}/my-assignment`, { token: m3.token });
  const m3TargetId = m3Mine.data.assignment.recipient.participantId;
  for (const p of detail.data.event.participants) {
    if (p.participantId !== pM3.participantId && p.participantId !== m3TargetId) {
      assert.equal(
        (await api(`/wishlists/event/${eventId}/participant/${p.participantId}`, { token: m3.token })).status,
        403
      );
    }
  }

  // Host marks m2 dropped out; m2 can no longer add wishlist items
  const drop = await api(`/events/${eventId}/participants/${pM2.participantId}/dropout`, {
    method: 'POST',
    token: host.token,
  });
  assert.equal(drop.status, 200);

  const wishAfterDrop = await api(`/wishlists/event/${eventId}`, {
    method: 'POST',
    token: m2.token,
    body: { title: 'Should fail' },
  });
  assert.equal(wishAfterDrop.status, 403);
});

test('Smart Wishlist: eventId validation, budget/currency override, empty search, and low budget handling', async () => {
  const host = await api('/auth/register', {
    method: 'POST',
    body: { name: 'SW Host', email: 'swhost@test.local', password: 'Password123!' },
  });
  const ev = await api('/events', {
    method: 'POST',
    token: host.data.token,
    body: { title: 'Tiny Budget Swap', budget: 25, currency: 'EUR', exchangeDate: '2026-12-25' },
  });
  const eventId = ev.data.event.id;

  // Empty eventId rejected with 400
  assert.equal((await api('/wishlists/suggestions?eventId=', { token: host.data.token })).status, 400);

  // Unknown eventId rejected with 404
  assert.equal((await api('/wishlists/suggestions?eventId=nonexistent-id', { token: host.data.token })).status, 404);

  // Unsupported currency rejected with 400
  assert.equal((await api('/wishlists/suggestions?budget=30&currency=XYZ', { token: host.data.token })).status, 400);

  // Authoritative event budget & currency override client query params
  const overrideRes = await api(`/wishlists/suggestions?eventId=${eventId}&budget=9999&currency=USD`, {
    token: host.data.token,
  });
  assert.equal(overrideRes.status, 200);
  assert.equal(overrideRes.data.budget, 25);
  assert.equal(overrideRes.data.currency, 'EUR');
  assert.ok(overrideRes.data.suggestions.length > 0);
  assert.ok(overrideRes.data.suggestions.every((i) => i.estimatedPrice <= 25 && i.currency === 'EUR'));

  // Empty recommendations when query has no matches
  const emptyRes = await api(`/wishlists/suggestions?eventId=${eventId}&q=zzzzunlikelygiftkeyword`, {
    token: host.data.token,
  });
  assert.equal(emptyRes.status, 200);
  assert.deepEqual(emptyRes.data.suggestions, []);

  // Low budget returns honest fallback note
  const lowBudget = await api('/wishlists/suggestions?budget=3&currency=USD', {
    token: host.data.token,
  });
  assert.equal(lowBudget.status, 200);
  assert.ok(lowBudget.data.note);
  assert.ok(lowBudget.data.suggestions.length > 0);
});

test('Cognito mode: JWKS claim checks, error mapping, confirm/resend, and zero local fallback', async () => {
  env.authProvider = 'cognito';
  const expectedIssuer = `https://cognito-idp.${env.awsRegion}.amazonaws.com/${env.cognitoUserPoolId}`;

  // Local JWT must NOT work in Cognito mode
  const localToken = jwt.sign({ sub: 'local-user-1' }, env.jwtSecret, { expiresIn: '1h' });
  __setCognitoVerifierForTests({
    async verify() {
      throw new Error('Signature verification failed');
    },
  });
  assert.equal((await api('/auth/me', { token: localToken })).status, 401);

  // Wrong issuer rejected
  __setCognitoVerifierForTests({
    async verify() {
      return { sub: 'sub-1', iss: 'https://evil.example.com', token_use: 'id', aud: env.cognitoClientId };
    },
  });
  assert.equal((await api('/auth/me', { token: 'cog-token' })).status, 401);

  // Wrong audience rejected
  __setCognitoVerifierForTests({
    async verify() {
      return { sub: 'sub-1', iss: expectedIssuer, token_use: 'id', aud: 'wrong-client' };
    },
  });
  assert.equal((await api('/auth/me', { token: 'cog-token' })).status, 401);

  // Wrong token_use rejected
  __setCognitoVerifierForTests({
    async verify() {
      return { sub: 'sub-1', iss: expectedIssuer, token_use: 'access', aud: env.cognitoClientId };
    },
  });
  assert.equal((await api('/auth/me', { token: 'cog-token' })).status, 401);

  // Valid Cognito ID token provisions user and authenticates
  __setCognitoVerifierForTests({
    async verify(tok) {
      if (tok !== 'valid-id-token') throw new Error('Invalid');
      return {
        sub: 'cognito-sub-abc',
        email: 'maya.cog@example.com',
        name: 'Maya Cognito',
        iss: expectedIssuer,
        token_use: 'id',
        aud: env.cognitoClientId,
      };
    },
  });
  const okMe = await api('/auth/me', { token: 'valid-id-token' });
  assert.equal(okMe.status, 200);
  assert.equal(okMe.data.user.email, 'maya.cog@example.com');
  assert.equal(okMe.data.authProvider, 'cognito');

  // Cognito SignUp + Confirm + Resend + Error mapping
  __setCognitoClientForTests({
    async send(cmd) {
      const name = cmd.constructor.name;
      if (name === 'SignUpCommand') {
        if (cmd.input.Username === 'exists@example.com') {
          const e = new Error('Exists');
          e.name = 'UsernameExistsException';
          throw e;
        }
        return { UserSub: 'sub-new-99', UserConfirmed: false };
      }
      if (name === 'ConfirmSignUpCommand') {
        if (cmd.input.ConfirmationCode === '000000') {
          const e = new Error('Bad code');
          e.name = 'CodeMismatchException';
          throw e;
        }
        return {};
      }
      if (name === 'ResendConfirmationCodeCommand') return {};
      if (name === 'InitiateAuthCommand') {
        if (cmd.input.AuthParameters.USERNAME === 'unconfirmed@example.com') {
          const e = new Error('Not confirmed');
          e.name = 'UserNotConfirmedException';
          throw e;
        }
        return { AuthenticationResult: { IdToken: 'valid-id-token', AccessToken: 'valid-access-token' } };
      }
      return {};
    },
  });

  const reg = await api('/auth/register', {
    method: 'POST',
    body: { name: 'New Cognito User', email: 'new.cog@example.com', password: 'Password123!' },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.requiresEmailVerification, true);
  assert.equal(reg.data.token, null);

  assert.equal(
    (await api('/auth/register', {
      method: 'POST',
      body: { name: 'Dup User', email: 'exists@example.com', password: 'Password123!' },
    })).status,
    409
  );

  assert.equal(
    (await api('/auth/confirm', { method: 'POST', body: { email: 'new.cog@example.com', code: '000000' } })).status,
    400
  );
  assert.equal(
    (await api('/auth/confirm', { method: 'POST', body: { email: 'new.cog@example.com', code: '123456' } })).status,
    200
  );
  assert.equal(
    (await api('/auth/resend-code', { method: 'POST', body: { email: 'new.cog@example.com' } })).status,
    200
  );
  assert.equal(
    (await api('/auth/login', { method: 'POST', body: { email: 'unconfirmed@example.com', password: 'Password123!' } })).status,
    403
  );
});
