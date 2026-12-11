import { Router } from 'express';
import { loginAdmin } from '../controllers/authController';

export const authRoutes = Router();

authRoutes.post('/login', loginAdmin);
