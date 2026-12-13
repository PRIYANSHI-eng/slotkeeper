import { Router } from 'express';
import {
  getAdminSettings,
  getAppointments,
  patchAppointmentStatus,
  putAdminSettings,
} from '../controllers/adminController';
import { requireAdmin } from '../middleware/requireAdmin';

/** Routes for the business owner. Every one of them needs a valid login token. */
export const adminRoutes = Router();

adminRoutes.use(requireAdmin);

adminRoutes.get('/appointments', getAppointments);
adminRoutes.patch('/appointments/:id', patchAppointmentStatus);
adminRoutes.get('/settings', getAdminSettings);
adminRoutes.put('/settings', putAdminSettings);
