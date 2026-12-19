import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { dynamoRepo, __setDynamoClientForTests } from '../src/db/dynamodb.js';

afterEach(() => {
  __setDynamoClientForTests(null);
});

test('DynamoDB createUser strips null cognitoSub GSI key and enforces ConditionExpression', async () => {
  const sent = [];
  __setDynamoClientForTests({
    async send(cmd) {
      sent.push(cmd);
      return {};
    },
  });

  await dynamoRepo.createUser({
    id: 'u1',
    name: 'Local User',
    email: 'LOCAL@EXAMPLE.COM',
    passwordHash: 'hashed',
    cognitoSub: null,
  });

  assert.equal(sent.length, 1);
  assert.equal(sent[0].constructor.name, 'PutCommand');
  assert.equal(sent[0].input.Item.email, 'local@example.com');
  assert.equal('cognitoSub' in sent[0].input.Item, false, 'null GSI key must be omitted');
  assert.equal(sent[0].input.ConditionExpression, 'attribute_not_exists(id)');
});

test('DynamoDB GSI queries use email-index, cognitoSub-index, inviteCode-index, and eventId-index', async () => {
  const queries = [];
  __setDynamoClientForTests({
    async send(cmd) {
      queries.push({ type: cmd.constructor.name, input: cmd.input });
      return { Items: [{ id: 'x1' }] };
    },
  });

  await dynamoRepo.findUserByEmail('TEST@Example.com');
  await dynamoRepo.findUserByCognitoSub('sub-123');
  const emptySub = await dynamoRepo.findUserByCognitoSub(null);
  await dynamoRepo.findEventByInviteCode('demo-2026');
  await dynamoRepo.listWishlistItems('ev-1');

  assert.equal(emptySub, null);
  assert.equal(queries[0].input.IndexName, 'email-index');
  assert.equal(queries[0].input.ExpressionAttributeValues[':email'], 'test@example.com');
  assert.equal(queries[1].input.IndexName, 'cognitoSub-index');
  assert.equal(queries[2].input.IndexName, 'inviteCode-index');
  assert.equal(queries[2].input.ExpressionAttributeValues[':code'], 'DEMO-2026');
  assert.equal(queries[3].input.IndexName, 'eventId-index');
});

test('DynamoDB listEventsForUser paginates across LastEvaluatedKey', async () => {
  let page = 0;
  __setDynamoClientForTests({
    async send() {
      page += 1;
      if (page === 1) {
        return {
          Items: [{ id: 'e1', hostId: 'u1', participants: [], createdAt: '2026-01-01' }],
          LastEvaluatedKey: { id: 'e1' },
        };
      }
      return {
        Items: [{ id: 'e2', hostId: 'u2', participants: [{ userId: 'u1' }], createdAt: '2026-02-01' }],
      };
    },
  });

  const events = await dynamoRepo.listEventsForUser('u1');
  assert.equal(page, 2);
  assert.deepEqual(events.map((e) => e.id), ['e2', 'e1']);
});

test('DynamoDB replaceAssignmentsForEvent chunks >25 items and retries UnprocessedItems', async () => {
  const batches = [];
  let retried = false;

  __setDynamoClientForTests({
    async send(cmd) {
      if (cmd.constructor.name === 'QueryCommand') return { Items: [] };
      if (cmd.constructor.name === 'BatchWriteCommand') {
        const key = Object.keys(cmd.input.RequestItems)[0];
        const reqs = cmd.input.RequestItems[key];
        batches.push(reqs.length);
        if (!retried && reqs.length === 25) {
          retried = true;
          return { UnprocessedItems: { [key]: [reqs[0]] } };
        }
        return {};
      }
      return {};
    },
  });

  const assignments = Array.from({ length: 30 }, (_, i) => ({
    id: `a-${i}`,
    giverId: `g-${i}`,
    receiverId: `r-${(i + 1) % 30}`,
  }));

  const saved = await dynamoRepo.replaceAssignmentsForEvent('ev-big', assignments);
  assert.equal(saved.length, 30);
  assert.deepEqual(batches, [25, 1, 5]);
});

test('DynamoDB updateEvent returns null when ConditionalCheckFailedException occurs', async () => {
  __setDynamoClientForTests({
    async send() {
      const err = new Error('Missing');
      err.name = 'ConditionalCheckFailedException';
      throw err;
    },
  });

  const updated = await dynamoRepo.updateEvent('missing-id', { title: 'Nope' });
  assert.equal(updated, null);
});
