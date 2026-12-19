import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  QueryCommand,
  ScanCommand,
  DeleteCommand,
  BatchWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { env } from '../config/env.js';
import { conflict } from '../utils/errors.js';

let docClient = null;

function getClient() {
  if (!docClient) {
    const baseClient = new DynamoDBClient({ region: env.awsRegion });
    docClient = DynamoDBDocumentClient.from(baseClient, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  return docClient;
}

// Test hook so contract tests can verify DynamoDB commands without live AWS credentials
export function __setDynamoClientForTests(client) {
  docClient = client;
}

const t = () => env.dynamoTables;

function isConditionalFailure(err) {
  return err?.name === 'ConditionalCheckFailedException';
}

function stripNullOptionalKeys(record, optionalKeys = []) {
  const cleaned = { ...record };
  for (const key of optionalKeys) {
    if (cleaned[key] === null || cleaned[key] === '') {
      delete cleaned[key];
    }
  }
  return cleaned;
}

async function queryAll(params) {
  const items = [];
  let ExclusiveStartKey = undefined;
  do {
    const res = await getClient().send(new QueryCommand({ ...params, ExclusiveStartKey }));
    if (res.Items?.length) items.push(...res.Items);
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

async function scanAll(params) {
  const items = [];
  let ExclusiveStartKey = undefined;
  do {
    const res = await getClient().send(new ScanCommand({ ...params, ExclusiveStartKey }));
    if (res.Items?.length) items.push(...res.Items);
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

async function batchWriteWithRetry(tableName, requests) {
  for (let i = 0; i < requests.length; i += 25) {
    let pending = { [tableName]: requests.slice(i, i + 25) };
    let attempts = 0;

    while (pending[tableName]?.length) {
      const res = await getClient().send(new BatchWriteCommand({ RequestItems: pending }));
      const unprocessed = res.UnprocessedItems?.[tableName];
      if (!unprocessed?.length) break;

      attempts += 1;
      if (attempts > 5) {
        throw new Error(`DynamoDB BatchWrite left ${unprocessed.length} unprocessed items in ${tableName}.`);
      }
      await new Promise((resolve) => setTimeout(resolve, 40 * 2 ** attempts));
      pending = { [tableName]: unprocessed };
    }
  }
}

async function batchDelete(tableName, keys) {
  await batchWriteWithRetry(
    tableName,
    keys.map((Key) => ({ DeleteRequest: { Key } }))
  );
}

/**
 * AWS DynamoDB repository implementation matching the exact same contract as mongoRepo.
 * Tables & GSIs are provisioned by infra/template.yaml (AWS SAM).
 */
export const dynamoRepo = {
  provider: 'dynamodb',

  async health() {
    try {
      await getClient().send(new ScanCommand({ TableName: t().events, Limit: 1 }));
      return { ok: true, provider: 'dynamodb', region: env.awsRegion };
    } catch (err) {
      return { ok: false, provider: 'dynamodb', error: err.name || 'DynamoDBUnavailable' };
    }
  },

  // Users (PK: id, GSI: email-index, GSI: cognitoSub-index)
  // NOTE: cognitoSub is a String GSI key, so null/empty MUST be omitted or DynamoDB rejects PutItem.
  async createUser(user) {
    const now = new Date().toISOString();
    const record = stripNullOptionalKeys(
      { ...user, email: user.email.toLowerCase(), createdAt: now, updatedAt: now },
      ['cognitoSub', 'passwordHash']
    );
    try {
      await getClient().send(
        new PutCommand({
          TableName: t().users,
          Item: record,
          ConditionExpression: 'attribute_not_exists(id)',
        })
      );
    } catch (err) {
      if (isConditionalFailure(err)) throw conflict('A user with this ID already exists.');
      throw err;
    }
    return record;
  },
  async findUserById(id) {
    const res = await getClient().send(new GetCommand({ TableName: t().users, Key: { id } }));
    return res.Item || null;
  },
  async findUserByEmail(email) {
    const res = await getClient().send(
      new QueryCommand({
        TableName: t().users,
        IndexName: 'email-index',
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { ':email': email.toLowerCase() },
        Limit: 1,
      })
    );
    return res.Items?.[0] || null;
  },
  async findUserByCognitoSub(sub) {
    if (!sub) return null;
    const res = await getClient().send(
      new QueryCommand({
        TableName: t().users,
        IndexName: 'cognitoSub-index',
        KeyConditionExpression: 'cognitoSub = :sub',
        ExpressionAttributeValues: { ':sub': sub },
        Limit: 1,
      })
    );
    return res.Items?.[0] || null;
  },

  // Events (PK: id, GSI: inviteCode-index)
  async createEvent(event) {
    const now = new Date().toISOString();
    const record = {
      ...event,
      inviteCode: event.inviteCode.toUpperCase(),
      createdAt: now,
      updatedAt: now,
    };
    try {
      await getClient().send(
        new PutCommand({
          TableName: t().events,
          Item: record,
          ConditionExpression: 'attribute_not_exists(id)',
        })
      );
    } catch (err) {
      if (isConditionalFailure(err)) throw conflict('An event with this ID already exists.');
      throw err;
    }
    return record;
  },
  async findEventById(id) {
    const res = await getClient().send(new GetCommand({ TableName: t().events, Key: { id } }));
    return res.Item || null;
  },
  async findEventByInviteCode(code) {
    const res = await getClient().send(
      new QueryCommand({
        TableName: t().events,
        IndexName: 'inviteCode-index',
        KeyConditionExpression: 'inviteCode = :code',
        ExpressionAttributeValues: { ':code': code.toUpperCase() },
        Limit: 1,
      })
    );
    return res.Items?.[0] || null;
  },
  async listEventsForUser(userId) {
    const allEvents = await scanAll({ TableName: t().events });
    return allEvents
      .filter(
        (ev) =>
          ev.hostId === userId ||
          (ev.participants || []).some((p) => p.userId === userId)
      )
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },
  async updateEvent(id, eventData) {
    const updated = {
      ...eventData,
      id,
      inviteCode: eventData.inviteCode ? eventData.inviteCode.toUpperCase() : eventData.inviteCode,
      updatedAt: new Date().toISOString(),
    };
    try {
      await getClient().send(
        new PutCommand({
          TableName: t().events,
          Item: updated,
          ConditionExpression: 'attribute_exists(id)',
        })
      );
    } catch (err) {
      if (isConditionalFailure(err)) return null;
      throw err;
    }
    return updated;
  },
  async deleteEvent(id) {
    await getClient().send(new DeleteCommand({ TableName: t().events, Key: { id } }));
    const assignments = await dynamoRepo.listAssignmentsForEvent(id);
    if (assignments.length) {
      await batchDelete(
        t().assignments,
        assignments.map((a) => ({ eventId: a.eventId, giverId: a.giverId }))
      );
    }
    const items = await dynamoRepo.listWishlistItems(id);
    if (items.length) {
      await batchDelete(
        t().wishlists,
        items.map((w) => ({ id: w.id }))
      );
    }
  },

  // Assignments (PK: eventId, SK: giverId)
  async replaceAssignmentsForEvent(eventId, assignments) {
    const existing = await dynamoRepo.listAssignmentsForEvent(eventId);
    if (existing.length) {
      await batchDelete(
        t().assignments,
        existing.map((a) => ({ eventId: a.eventId, giverId: a.giverId }))
      );
    }
    const now = new Date().toISOString();
    const records = assignments.map((a) => ({ ...a, eventId, createdAt: now, updatedAt: now }));
    if (records.length) {
      await batchWriteWithRetry(
        t().assignments,
        records.map((Item) => ({ PutRequest: { Item } }))
      );
    }
    return records;
  },
  async listAssignmentsForEvent(eventId) {
    return queryAll({
      TableName: t().assignments,
      KeyConditionExpression: 'eventId = :eid',
      ExpressionAttributeValues: { ':eid': eventId },
    });
  },
  async findAssignmentForUser(eventId, userId) {
    const all = await dynamoRepo.listAssignmentsForEvent(eventId);
    return all.find((a) => a.giverUserId === userId) || null;
  },
  async findAssignmentByGiver(eventId, giverId) {
    const res = await getClient().send(
      new GetCommand({ TableName: t().assignments, Key: { eventId, giverId } })
    );
    return res.Item || null;
  },

  // Wishlists (PK: id, GSI: eventId-index)
  async listWishlistItems(eventId, participantId) {
    const items = await queryAll({
      TableName: t().wishlists,
      IndexName: 'eventId-index',
      KeyConditionExpression: 'eventId = :eid',
      ExpressionAttributeValues: { ':eid': eventId },
    });
    const filtered = participantId
      ? items.filter((i) => i.participantId === participantId)
      : items;
    return filtered.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },
  async findWishlistItemById(id) {
    const res = await getClient().send(new GetCommand({ TableName: t().wishlists, Key: { id } }));
    return res.Item || null;
  },
  async createWishlistItem(item) {
    const now = new Date().toISOString();
    const record = { ...item, createdAt: now, updatedAt: now };
    try {
      await getClient().send(
        new PutCommand({
          TableName: t().wishlists,
          Item: record,
          ConditionExpression: 'attribute_not_exists(id)',
        })
      );
    } catch (err) {
      if (isConditionalFailure(err)) throw conflict('A wishlist item with this ID already exists.');
      throw err;
    }
    return record;
  },
  async updateWishlistItem(id, updates) {
    const existing = await dynamoRepo.findWishlistItemById(id);
    if (!existing) return null;
    const updated = { ...existing, ...updates, id, updatedAt: new Date().toISOString() };
    try {
      await getClient().send(
        new PutCommand({
          TableName: t().wishlists,
          Item: updated,
          ConditionExpression: 'attribute_exists(id)',
        })
      );
    } catch (err) {
      if (isConditionalFailure(err)) return null;
      throw err;
    }
    return updated;
  },
  async deleteWishlistItem(id) {
    await getClient().send(new DeleteCommand({ TableName: t().wishlists, Key: { id } }));
  },
};
