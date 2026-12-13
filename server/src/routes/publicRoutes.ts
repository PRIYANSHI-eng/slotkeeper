import { Router } from 'express';
import {
  cancelAppointment,
  createAppointment,
  getBusiness,
  getSlots,
  lookupAppointment,
} from '../controllers/publicController';

/** Routes anyone can call without logging in. */
export const publicRoutes = Router();

publicRoutes.get('/business', getBusiness);
publicRoutes.get('/slots', getSlots);
publicRoutes.post('/appointments', createAppointment);
publicRoutes.post('/appointments/lookup', lookupAppointment);
publicRoutes.post('/appointments/cancel', cancelAppointment);
