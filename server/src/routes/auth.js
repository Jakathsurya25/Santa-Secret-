import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  registerUser,
  loginUser,
  confirmCognitoRegistration,
  resendCognitoCode,
  signOutUser,
} from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, asyncHandler } from '../middleware/validate.js';
import { env } from '../config/env.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 10000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in a few minutes.' },
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const confirmSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  code: z.string().trim().min(4, 'Verification code is required').max(16),
});

const resendSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

router.get('/config', (_req, res) => {
  res.json({
    authProvider: env.authProvider,
    dataProvider: env.dataProvider,
  });
});

router.post(
  '/register',
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await registerUser(req.body);
    res.status(201).json(result);
  })
);

router.post(
  '/confirm',
  authLimiter,
  validateBody(confirmSchema),
  asyncHandler(async (req, res) => {
    const result = await confirmCognitoRegistration(req.body);
    res.json(result);
  })
);

router.post(
  '/resend-code',
  authLimiter,
  validateBody(resendSchema),
  asyncHandler(async (req, res) => {
    const result = await resendCognitoCode(req.body);
    res.json(result);
  })
);

router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await loginUser(req.body);
    res.json(result);
  })
);

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user, authProvider: env.authProvider });
});

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken : null;
    const result = await signOutUser(accessToken);
    res.json(result);
  })
);

export default router;
