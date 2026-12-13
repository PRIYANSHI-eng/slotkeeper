import { Settings, type DayHours, type SettingsDoc } from '../models/Settings';

/** What a new installation starts with: Monday to Saturday, 09:00-17:00, 30-minute slots. */
export const DEFAULT_SETTINGS = {
  businessName: 'SlotKeeper Clinic',
  slotMinutes: 30,
  weeklyHours: [0, 1, 2, 3, 4, 5, 6].map((day): DayHours => ({
    day,
    isOpen: day !== 0,
    openTime: '09:00',
    closeTime: '17:00',
  })),
  holidays: [] as string[],
};

export type EditableSettings = Pick<
  SettingsDoc,
  'businessName' | 'slotMinutes' | 'weeklyHours' | 'holidays'
>;

/**
 * Returns the one settings document, creating it with defaults the first time.
 *
 * "upsert" = update if it exists, insert if it does not, in one database
 * operation. $setOnInsert only writes the defaults when inserting, so
 * existing settings are never overwritten.
 */
export async function getSettings(): Promise<EditableSettings> {
  return Settings.findOneAndUpdate(
    { key: 'main' },
    { $setOnInsert: DEFAULT_SETTINGS },
    { upsert: true, returnDocument: 'after' },
  )
    .select('businessName slotMinutes weeklyHours holidays -_id')
    .lean<EditableSettings>()
    .orFail();
}

export async function updateSettings(changes: EditableSettings): Promise<EditableSettings> {
  return Settings.findOneAndUpdate(
    { key: 'main' },
    { $set: changes },
    { upsert: true, returnDocument: 'after', runValidators: true },
  )
    .select('businessName slotMinutes weeklyHours holidays -_id')
    .lean<EditableSettings>()
    .orFail();
}
