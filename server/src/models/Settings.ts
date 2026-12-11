import { Schema, model } from 'mongoose';

/** Opening hours for one day of the week. */
export interface DayHours {
  /** 0 = Sunday, 1 = Monday ... 6 = Saturday (same as JavaScript's getDay). */
  day: number;
  isOpen: boolean;
  /** 24-hour "HH:mm" in business time, for example "09:00". */
  openTime: string;
  closeTime: string;
}

export interface SettingsDoc {
  /** Always "main". The unique index makes sure only one settings document exists. */
  key: string;
  businessName: string;
  slotMinutes: number;
  weeklyHours: DayHours[];
  /** Dates the business is closed, as "YYYY-MM-DD" in business time. */
  holidays: string[];
}

const dayHoursSchema = new Schema<DayHours>(
  {
    day: { type: Number, required: true, min: 0, max: 6 },
    isOpen: { type: Boolean, required: true },
    openTime: { type: String, required: true },
    closeTime: { type: String, required: true },
  },
  { _id: false },
);

const settingsSchema = new Schema<SettingsDoc>(
  {
    key: { type: String, required: true, unique: true, default: 'main' },
    businessName: { type: String, required: true, trim: true },
    slotMinutes: { type: Number, required: true },
    weeklyHours: { type: [dayHoursSchema], required: true },
    holidays: { type: [String], default: [] },
  },
  { timestamps: true },
);

export const Settings = model<SettingsDoc>('Settings', settingsSchema);
