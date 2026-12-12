import { CircleCheck, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { fetchSettings, saveSettings } from '../api/adminApi';
import { ApiError, getErrorMessage, isUnauthorized, type FieldError } from '../api/http';
import type { DayHours, Settings } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { TextField } from '../components/TextField';
import { WEEKDAY_NAMES, formatDateString, todayInBusinessTime } from '../utils/format';
import { countSlots } from '../utils/schedule';

/** The owner sets the business name, slot length, opening hours and holidays. */
export function SettingsPage() {
  const { token, logout } = useAuth();

  // "settings" is what the form shows; "savedSettings" is what the server has.
  // Comparing the two tells us whether there are unsaved changes.
  const [settings, setSettings] = useState<Settings | null>(null);
  const [savedSettings, setSavedSettings] = useState<Settings | null>(null);
  const [allowedSlotMinutes, setAllowedSlotMinutes] = useState<number[]>([]);
  const [newHoliday, setNewHoliday] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let ignore = false;

    fetchSettings(token)
      .then((data) => {
        if (ignore) return;
        setSettings(data.settings);
        setSavedSettings(data.settings);
        setAllowedSlotMinutes(data.allowedSlotMinutes);
      })
      .catch((caught) => {
        if (ignore) return;
        if (isUnauthorized(caught)) logout();
        else setError(getErrorMessage(caught));
      });

    return () => {
      ignore = true;
    };
  }, [token, logout]);

  /** Changes part of the form and hides the old "saved" message. */
  function update(changes: Partial<Settings>) {
    setSettings((current) => (current ? { ...current, ...changes } : current));
    setNotice(null);
  }

  function updateDay(day: number, changes: Partial<DayHours>) {
    if (!settings) return;
    update({
      weeklyHours: settings.weeklyHours.map((entry) =>
        entry.day === day ? { ...entry, ...changes } : entry,
      ),
    });
  }

  function addHoliday() {
    if (!settings || !newHoliday || settings.holidays.includes(newHoliday)) return;
    update({ holidays: [...settings.holidays, newHoliday].sort() });
    setNewHoliday('');
  }

  function removeHoliday(date: string) {
    if (!settings) return;
    update({ holidays: settings.holidays.filter((entry) => entry !== date) });
  }

  function discardChanges() {
    setSettings(savedSettings);
    setError(null);
    setFieldErrors([]);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token || !settings) return;

    setIsSaving(true);
    setError(null);
    setFieldErrors([]);
    setNotice(null);

    try {
      const data = await saveSettings(token, settings);
      setSettings(data.settings);
      setSavedSettings(data.settings);
      setNotice('Settings saved.');
    } catch (caught) {
      if (isUnauthorized(caught)) {
        logout();
        return;
      }
      setError(getErrorMessage(caught));
      if (caught instanceof ApiError) setFieldErrors(caught.details);
    } finally {
      setIsSaving(false);
    }
  }

  /** "weeklyHours.1.closeTime" -> "Monday: Closing time must be after opening time." */
  function describeFieldError(detail: FieldError): string {
    const match = /^weeklyHours\.(\d)\./.exec(detail.field);
    const entry = match && settings?.weeklyHours[Number(match[1])];
    return entry ? `${WEEKDAY_NAMES[entry.day]}: ${detail.message}` : detail.message;
  }

  if (!settings) {
    return error ? <Alert kind="error">{error}</Alert> : <p className="muted">Loading settings…</p>;
  }

  // Both objects have the same shape and key order, so comparing their JSON text is enough.
  const isDirty = JSON.stringify(settings) !== JSON.stringify(savedSettings);

  return (
    <>
      <div className="page-heading">
        <h1>Settings</h1>
        <p className="lead">Changes apply to new bookings. Existing bookings are not changed.</p>
      </div>

      <form className="stack" onSubmit={handleSubmit} noValidate>
        <section className="card settings-section">
          <div className="section-intro">
            <h2>Business</h2>
            <p>The name customers see, and how long one appointment lasts.</p>
          </div>
          <div className="form">
            <TextField
              label="Business name"
              value={settings.businessName}
              maxLength={60}
              onChange={(event) => update({ businessName: event.target.value })}
            />
            <div className="field">
              <label htmlFor="slot-minutes">Slot length</label>
              <select
                id="slot-minutes"
                value={settings.slotMinutes}
                onChange={(event) => update({ slotMinutes: Number(event.target.value) })}
              >
                {allowedSlotMinutes.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutes
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="card settings-section">
          <div className="section-intro">
            <h2>Opening hours</h2>
            <p>Switch a day off to close it. The slot count updates as you type.</p>
          </div>
          <div className="hours">
            {settings.weeklyHours.map((entry) => {
              const dayName = WEEKDAY_NAMES[entry.day];
              const slotCount = countSlots(entry.openTime, entry.closeTime, settings.slotMinutes);

              return (
                <div key={entry.day} className="hours-row">
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={entry.isOpen}
                      onChange={(event) => updateDay(entry.day, { isOpen: event.target.checked })}
                    />
                    <span className="switch-track" aria-hidden />
                    {dayName}
                  </label>

                  {entry.isOpen ? (
                    <>
                      <div className="hours-times">
                        <input
                          type="time"
                          aria-label={`${dayName} opening time`}
                          value={entry.openTime}
                          onChange={(event) =>
                            updateDay(entry.day, { openTime: event.target.value })
                          }
                        />
                        <span>to</span>
                        <input
                          type="time"
                          aria-label={`${dayName} closing time`}
                          value={entry.closeTime}
                          onChange={(event) =>
                            updateDay(entry.day, { closeTime: event.target.value })
                          }
                        />
                      </div>
                      <span className="hours-count">
                        {slotCount} {slotCount === 1 ? 'slot' : 'slots'}
                      </span>
                      {slotCount === 0 && (
                        <p className="field-error">No slot fits between these times.</p>
                      )}
                    </>
                  ) : (
                    <span className="muted">Closed</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="card settings-section">
          <div className="section-intro">
            <h2>Holidays</h2>
            <p>Single dates when you are closed. Nobody can book on them.</p>
          </div>
          <div>
            <div className="holiday-add">
              <label className="inline-field">
                Date
                <input
                  type="date"
                  value={newHoliday}
                  min={todayInBusinessTime()}
                  onChange={(event) => setNewHoliday(event.target.value)}
                />
              </label>
              <button type="button" className="button" disabled={!newHoliday} onClick={addHoliday}>
                <Plus size={16} aria-hidden />
                Add holiday
              </button>
            </div>

            {settings.holidays.length === 0 ? (
              <p className="muted">No holidays added.</p>
            ) : (
              <ul className="chip-list">
                {settings.holidays.map((date) => (
                  <li key={date} className="chip">
                    {formatDateString(date)}
                    <button
                      type="button"
                      aria-label={`Remove ${formatDateString(date)}`}
                      onClick={() => removeHoliday(date)}
                    >
                      <X size={14} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {error && (
          <Alert kind="error">
            {error}
            {fieldErrors.length > 0 && (
              <ul>
                {fieldErrors.map((detail) => (
                  <li key={`${detail.field}-${detail.message}`}>{describeFieldError(detail)}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <div className="save-bar">
          {notice ? (
            <span className="save-status saved" role="status">
              <CircleCheck size={17} aria-hidden />
              {notice}
            </span>
          ) : (
            <span className={`save-status${isDirty ? ' dirty' : ''}`}>
              {isDirty ? 'You have unsaved changes' : 'Everything is saved'}
            </span>
          )}

          {isDirty && (
            <button type="button" className="button ghost" onClick={discardChanges}>
              Discard
            </button>
          )}
          <button type="submit" className="button primary" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </form>
    </>
  );
}
