import { verifyAccessToken } from '../services/authService.js';
import { unauthorized } from '../utils/errors.js';

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token) {
      return next(unauthorized('Please sign in to continue.'));
    }
    req.user = await verifyAccessToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}
