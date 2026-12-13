import type { Request, Response } from 'express';
import { loginSchema } from '../schemas/auth';
import { login } from '../services/authService';

/** POST /api/auth/login */
export async function loginAdmin(req: Request, res: Response) {
  const { email, password } = loginSchema.parse(req.body);
  const token = await login(email, password);

  res.json({ token });
}
