import { Router } from 'express';
import { getRepo } from '../db/index.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/', async (_req, res) => {
  const dbHealth = await getRepo().health();
  res.json({
    status: dbHealth.ok ? 'ok' : 'degraded',
    service: 'secret-santa-sorted-api',
    timestamp: new Date().toISOString(),
    modes: {
      dataProvider: env.dataProvider,
      authProvider: env.authProvider,
      environment: env.nodeEnv,
    },
    database: dbHealth,
  });
});

export default router;
