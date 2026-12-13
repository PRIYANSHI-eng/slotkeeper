import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { JWT_EXPIRES_IN } from '../constants';
import { Admin } from '../models/Admin';
import { AppError } from '../utils/AppError';

const JWT_ALGORITHM = 'HS256';
/** bcrypt work factor: higher is slower to compute, so harder to brute-force. */
const BCRYPT_ROUNDS = 10;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Checks the email and password and returns a signed token (JWT).
 * The token contains the admin's id and an expiry time. Only this server can
 * create a valid one, because only it knows JWT_SECRET.
 */
export async function login(email: string, password: string): Promise<string> {
  const admin = await Admin.findOne({ email });
  const passwordMatches = admin ? await bcrypt.compare(password, admin.passwordHash) : false;

  // Same message for "no such email" and "wrong password",
  // so the response does not reveal which emails exist.
  if (!admin || !passwordMatches) {
    throw AppError.unauthorized('Wrong email or password.');
  }

  return jwt.sign({}, env.JWT_SECRET, {
    subject: admin._id.toString(),
    expiresIn: JWT_EXPIRES_IN,
    algorithm: JWT_ALGORITHM,
  });
}

/** Returns the admin id inside a token, or throws 401 if it is invalid or expired. */
export function verifyToken(token: string): string {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
    if (typeof payload === 'string' || !payload.sub) {
      throw new Error('Token has no subject');
    }
    return payload.sub;
  } catch {
    throw AppError.unauthorized('Your session has expired. Please log in again.');
  }
}
