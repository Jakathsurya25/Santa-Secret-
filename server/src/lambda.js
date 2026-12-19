/**
 * AWS Lambda entrypoint for Secret Santa, Sorted API.
 * Lives inside server/src so AWS SAM bundles server/package.json & node_modules cleanly.
 */
import serverless from 'serverless-http';
import { validateEnv } from './config/env.js';
import { initDatabase } from './db/index.js';
import { createApp } from './app.js';

let cachedHandler = null;

async function getHandler() {
  if (!cachedHandler) {
    validateEnv();
    await initDatabase();
    const app = createApp();
    cachedHandler = serverless(app);
  }
  return cachedHandler;
}

/**
 * Strip API Gateway HTTP API (v2) custom stage prefix when present (e.g. /prod/api/health -> /api/health).
 */
function normalizeApiGatewayEvent(event) {
  const stage = event?.requestContext?.stage;
  if (!stage || stage === '$default') return event;

  const prefix = `/${stage}`;
  const rawPath = event.rawPath;
  if (typeof rawPath === 'string' && (rawPath === prefix || rawPath.startsWith(`${prefix}/`))) {
    const stripped = rawPath.slice(prefix.length) || '/';
    return {
      ...event,
      rawPath: stripped,
      requestContext: {
        ...event.requestContext,
        http: event.requestContext?.http
          ? { ...event.requestContext.http, path: stripped }
          : undefined,
      },
    };
  }
  return event;
}

export async function handler(event, context) {
  context.callbackWaitsForEmptyEventLoop = false;
  const serverlessHandler = await getHandler();
  return serverlessHandler(normalizeApiGatewayEvent(event), context);
}
