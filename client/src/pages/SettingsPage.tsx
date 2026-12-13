import { CircleCheck, Plus, X } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { fetchSettings, saveSettings } from '../api/adminApi';
import { ApiError, getErrorMessage, isUnauthorized, type FieldError } from '../api/http';
import type { DayHours, Settings } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { HoursPreview } from '../components/HoursPreview';
import { TextField } from '../components/TextField';
import { WEEKDAY_NAMES, formatDateString, todayInBusinessTime } from '../utils/format';
import { countSlots, openShare } from '../utils/schedule';

/** Today's weekday in business time: 0 is Sunday. A date at midnight UTC keeps its own weekday. */
function weekdayToday(): number {
  return new Date(`${todayInBusinessTime()}T00:00:00Z`).getUTCDay();
}

/**
 * The owner sets the business name, slot length, opening hours and holidays.
 *
 * Two halves, like the booking page: the form, and a stage that previews one
 * weekday on the dial with the values in the form, before they are saved.
 */
export function SettingsPage() {
  const { token, logout } = useAuth();

  // "settings" is what the form shows; "savedSettings" is what the server has.
  // Comparing the two tells us whether there are unsaved changes.
  const [settings, setSettings] = useState<Settings | null>(null);
  const [savedSettings, setSavedSettings] = useState<Settings | null>(null);
  const [allowedSlotMinutes, setAllowedSlotMinutes] = useState<number[]>([]);
  const [newHoliday, setNewHoliday] = useState('');
  // The weekday shown on the stage: the row last used in the form, or picked on the stage.
  const [previewDay, setPreviewDay] = useState(weekdayToday);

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

  const openDays = settings.weeklyHours.filter((entry) => entry.isOpen).length;

  return (
    <form className="board" onSubmit={handleSubmit} noValidate>
      <HoursPreview
        businessName={settings.businessName}
        slotMinutes={settings.slotMinutes}
        weeklyHours={settings.weeklyHours}
        day={previewDay}
        onPickDay={setPreviewDay}
      />

      <div className="board-main">
        <p className="steps-intro">
          Changes apply to new bookings. Existing bookings are not changed.
        </p>

        <section className="step">
          <header className="step-header">
            <h2>Business</h2>
          </header>
          <div className="form">
            <TextField
              label="Business name"
              value={settings.businessName}
              maxLength={60}
              onChange={(event) => update({ businessName: event.target.value })}
            />

            {/* Radio buttons drawn as tiles: the arrow keys move between them. */}
            <fieldset className="choice-tiles">
              <legend>Slot length</legend>
              {allowedSlotMinutes.map((minutes) => (
                <label
                  key={minutes}
                  className={minutes === settings.slotMinutes ? 'choice selected' : 'choice'}
                >
                  <input
                    type="radio"
                    name="slot-minutes"
                    checked={minutes === settings.slotMinutes}
                    onChange={() => update({ slotMinutes: minutes })}
                  />
                  <strong>{minutes}</strong>
                  minutes
                </label>
              ))}
            </fieldset>
          </div>
        </section>

        <section className="step">
          <header className="step-header">
            <h2>Opening hours</h2>
            <span className="step-hint">
              Open {openDays} {openDays === 1 ? 'day' : 'days'} a week
            </span>
          </header>
          <div className="hours">
            {settings.weeklyHours.map((entry) => {
              const dayName = WEEKDAY_NAMES[entry.day];
              const slotCount = countSlots(entry.openTime, entry.closeTime, settings.slotMinutes);
              // The bar shows the open hours inside a whole day, midnight to midnight.
              const share = openShare(entry.openTime, entry.closeTime);
              const barStyle: CSSProperties = {
                transform: entry.isOpen
                  ? `translateX(${share.start * 100}%) scaleX(${share.length})`
                  : 'scaleX(0)',
              };

              return (
                // Using a row (click or keyboard) shows that day on the stage.
                <div
                  key={entry.day}
                  className={entry.day === previewDay ? 'hours-row is-previewed' : 'hours-row'}
                  onClick={() => setPreviewDay(entry.day)}
                  onFocus={() => setPreviewDay(entry.day)}
                >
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
                    </>
                  ) : (
                    <span className="hours-closed">Closed</span>
                  )}

                  <span className="hours-bar" aria-hidden>
                    <span style={barStyle} />
                  </span>

                  {entry.isOpen && slotCount === 0 && (
                    <p className="field-error">No slot fits between these times.</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="step">
          <header className="step-header">
            <h2>Holidays</h2>
            <span className="step-hint">Single dates when you are closed</span>
          </header>
          <div className="holiday-add">
            <input
              type="date"
              aria-label="Holiday date"
              value={newHoliday}
              min={todayInBusinessTime()}
              onChange={(event) => setNewHoliday(event.target.value)}
            />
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
                <li key={date} className="chip rise-in">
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

        <div className={isDirty ? 'save-bar is-dirty' : 'save-bar'}>
          {notice ? (
            <span className="save-status saved" role="status">
              <CircleCheck size={17} className="pop" aria-hidden />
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
      </div>
    </form>
  );
}
