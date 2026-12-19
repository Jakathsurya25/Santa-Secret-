import { env } from '../config/env.js';
import { mongoRepo, connectMongo } from './mongo.js';
import { dynamoRepo } from './dynamodb.js';
import { memoryRepo } from './memory.js';

let activeRepo = null;

export function getRepo() {
  if (!activeRepo) {
    if (env.dataProvider === 'dynamodb') {
      activeRepo = dynamoRepo;
    } else if (env.dataProvider === 'memory') {
      activeRepo = memoryRepo;
    } else {
      activeRepo = mongoRepo;
    }
  }
  return activeRepo;
}

export async function initDatabase() {
  const repo = getRepo();
  if (repo.provider === 'mongodb') {
    await connectMongo();
  }
  return repo;
}
