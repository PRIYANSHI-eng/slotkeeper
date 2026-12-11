import type { RequestHandler } from 'express';
import { verifyToken } from '../services/authService';
import { AppError } from '../utils/AppError';

/**
 * Protects the owner-only routes.
 * The client sends the login token in a header:  Authorization: Bearer <token>
 * No token, or a token that fails the check, ends the request with 401.
 */
export const requireAdmin: RequestHandler = (req, res, next) => {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized();
  }

  // Keep the id where later handlers can read it.
  res.locals.adminId = verifyToken(token);
  next();
};
