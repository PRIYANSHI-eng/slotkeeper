/**
 * Form checks that run in the browser before anything is sent.
 * They give instant feedback. The server repeats every check, because a
 * request can always be sent without using this page.
 */

export interface BookingFormValues {
  customerName: string;
  customerPhone: string;
  note: string;
}

export type FormErrors<T> = Partial<Record<keyof T, string>>;

const PHONE_PATTERN = /^[6-9]\d{9}$/;
const BOOKING_CODE_LENGTH = 8;
export const NOTE_MAX_LENGTH = 200;

export function validatePhone(phone: string): string | undefined {
  if (!phone.trim()) return 'Phone number is required.';
  if (!PHONE_PATTERN.test(phone.trim())) return 'Enter a valid 10-digit mobile number.';
  return undefined;
}

export function validateBookingForm(values: BookingFormValues): FormErrors<BookingFormValues> {
  const errors: FormErrors<BookingFormValues> = {};
  const name = values.customerName.trim();

  if (!name) {
    errors.customerName = 'Name is required.';
  } else if (name.length < 2 || name.length > 60) {
    errors.customerName = 'Name must have 2 to 60 characters.';
  }

  const phoneError = validatePhone(values.customerPhone);
  if (phoneError) errors.customerPhone = phoneError;

  if (values.note.trim().length > NOTE_MAX_LENGTH) {
    errors.note = `Note must have at most ${NOTE_MAX_LENGTH} characters.`;
  }

  return errors;
}

export function validateBookingCode(code: string): string | undefined {
  if (!code.trim()) return 'Booking code is required.';
  if (code.trim().length !== BOOKING_CODE_LENGTH) return 'A booking code has 8 characters.';
  return undefined;
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}
