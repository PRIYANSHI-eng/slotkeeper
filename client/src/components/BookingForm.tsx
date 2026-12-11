import { useId, useState, type FormEvent } from 'react';
import type { FieldError } from '../api/http';
import {
  NOTE_MAX_LENGTH,
  hasErrors,
  validateBookingForm,
  type BookingFormValues,
  type FormErrors,
} from '../utils/validation';
import { TextField } from './TextField';

interface BookingFormProps {
  /** Label of the chosen slot, e.g. "Monday, 14 December 2026 at 9:30 am". */
  slotLabel: string;
  isSubmitting: boolean;
  /** Field errors sent back by the server, if any. */
  serverErrors: FieldError[];
  onSubmit: (values: BookingFormValues) => void;
}

const EMPTY_FORM: BookingFormValues = { customerName: '', customerPhone: '', note: '' };

/** The customer's details. Checks the input before calling onSubmit. */
export function BookingForm({ slotLabel, isSubmitting, serverErrors, onSubmit }: BookingFormProps) {
  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors<BookingFormValues>>({});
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

    onSubmit({
      customerName: values.customerName.trim(),
      customerPhone: values.customerPhone.trim(),
      note: values.note.trim(),
    });
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <p className="selected-slot">
        Booking for <strong>{slotLabel}</strong>
      </p>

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
          rows={3}
          value={values.note}
          maxLength={NOTE_MAX_LENGTH}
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

      <button type="submit" className="button primary" disabled={isSubmitting}>
        {isSubmitting ? 'Booking…' : 'Confirm booking'}
      </button>
    </form>
  );
}
