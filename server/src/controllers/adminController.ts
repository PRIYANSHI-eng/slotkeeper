import type { Request, Response } from 'express';
import { ALLOWED_SLOT_MINUTES } from '../constants';
import { adminListQuerySchema, updateStatusSchema } from '../schemas/appointment';
import { objectIdSchema } from '../schemas/common';
import { settingsSchema } from '../schemas/settings';
import { listAppointments, updateAppointmentStatus } from '../services/appointmentService';
import { getSettings, updateSettings } from '../services/settingsService';
import { toAppointmentResponse } from '../utils/serialize';

/** GET /api/admin/appointments?date=YYYY-MM-DD&status=booked */
export async function getAppointments(req: Request, res: Response) {
  const query = adminListQuerySchema.parse(req.query);
  const appointments = await listAppointments(query);

  res.json({ appointments: appointments.map(toAppointmentResponse) });
}

/** PATCH /api/admin/appointments/:id */
export async function patchAppointmentStatus(req: Request, res: Response) {
  const id = objectIdSchema.parse(req.params.id);
  const { status } = updateStatusSchema.parse(req.body);
  const appointment = await updateAppointmentStatus(id, status);

  res.json({ appointment: toAppointmentResponse(appointment) });
}

/** GET /api/admin/settings */
export async function getAdminSettings(_req: Request, res: Response) {
  const settings = await getSettings();

  res.json({ settings, allowedSlotMinutes: ALLOWED_SLOT_MINUTES });
}

/** PUT /api/admin/settings */
export async function putAdminSettings(req: Request, res: Response) {
  const changes = settingsSchema.parse(req.body);
  const settings = await updateSettings(changes);

  res.json({ settings, allowedSlotMinutes: ALLOWED_SLOT_MINUTES });
}
