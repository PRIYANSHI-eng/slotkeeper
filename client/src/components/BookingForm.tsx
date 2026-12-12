import { useId, useState, type FormEvent } from 'react';
import type { FieldError } from '../api/http';
import { clearSavedCustomer, loadSavedCustomer, saveCustomer } from '../utils/savedCustomer';
import {
  NOTE_MAX_LENGTH,
  hasErrors,
  validateBookingForm,
  type BookingFormValues,
  type FormErrors,
} from '../utils/validation';
import { TextField } from './TextField';

interface BookingFormProps {
  isSubmitting: boolean;
  /** Field errors sent back by the server, if any. */
  serverErrors: FieldError[];
  onSubmit: (values: BookingFormValues) => void;
}

/** Starts with the details saved on this device, if the customer chose to save them. */
function getInitialValues(): BookingFormValues {
  const saved = loadSavedCustomer();
  return {
    customerName: saved?.customerName ?? '',
    customerPhone: saved?.customerPhone ?? '',
    note: '',
  };
}

/** The customer's details. Checks the input before calling onSubmit. */
export function BookingForm({ isSubmitting, serverErrors, onSubmit }: BookingFormProps) {
  const [values, setValues] = useState(getInitialValues);
  const [errors, setErrors] = useState<FormErrors<BookingFormValues>>({});
  const [rememberMe, setRememberMe] = useState(() => loadSavedCustomer() !== null);
  const noteId = useId();

  /** A browser error wins; otherwise show what the server said about the field. */
  function errorFor(field: keyof BookingFormValues) {
    return errors[field] ?? serverErrors.find((entry) => entry.field === field)?.message;
  }

  function handleChange(field: keyof BookingFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    // Clear the message as soon as the user starts fixing the field.
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const found = validateBookingForm(values);
    setErrors(found);
    if (hasErrors(found)) return;

    const customerName = values.customerName.trim();
    const customerPhone = values.customerPhone.trim();

    // Saving is opt-in: without the tick, anything saved earlier is removed.
    if (rememberMe) saveCustomer({ customerName, customerPhone });
    else clearSavedCustomer();

    onSubmit({ customerName, customerPhone, note: values.note.trim() });
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <TextField
        label="Your name"
        value={values.customerName}
        error={errorFor('customerName')}
        autoComplete="name"
        maxLength={60}
        onChange={(event) => handleChange('customerName', event.target.value)}
      />

      <TextField
        label="Mobile number"
        value={values.customerPhone}
        error={errorFor('customerPhone')}
        hint="10 digits. You need it to view or cancel the booking."
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={10}
        onChange={(event) => handleChange('customerPhone', event.target.value.replace(/\D/g, ''))}
      />

      <div className="field">
        <label htmlFor={noteId}>Note (optional)</label>
        <textarea
          id={noteId}
          rows={2}
          value={values.note}
          maxLength={NOTE_MAX_LENGTH}
          placeholder="Anything we should know before your visit"
          aria-invalid={errorFor('note') ? true : undefined}
          onChange={(event) => handleChange('note', event.target.value)}
        />
        {errorFor('note') ? (
          <p className="field-error">{errorFor('note')}</p>
        ) : (
          <p className="field-hint">
            {values.note.length}/{NOTE_MAX_LENGTH}
          </p>
        )}
      </div>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(event) => setRememberMe(event.target.checked)}
        />
        Remember my name and number on this device
      </label>

      <button type="submit" className="button primary block" disabled={isSubmitting}>
        {isSubmitting ? 'Booking…' : 'Confirm booking'}
      </button>
    </form>
  );
}
