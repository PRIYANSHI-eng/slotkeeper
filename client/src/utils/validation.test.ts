import { describe, expect, it } from 'vitest';
import { hasErrors, validateBookingCode, validateBookingForm, validatePhone } from './validation';

const validForm = { customerName: 'Asha Verma', customerPhone: '9876543210', note: '' };

describe('validateBookingForm', () => {
  it('finds no errors in a correct form', () => {
    expect(validateBookingForm(validForm)).toEqual({});
  });

  it('requires a name', () => {
    expect(validateBookingForm({ ...validForm, customerName: '   ' }).customerName).toBe(
      'Name is required.',
    );
  });

  it('rejects a one-letter name', () => {
    expect(validateBookingForm({ ...validForm, customerName: 'A' }).customerName).toBeDefined();
  });

  it('rejects a note longer than 200 characters', () => {
    expect(validateBookingForm({ ...validForm, note: 'x'.repeat(201) }).note).toBeDefined();
  });

  it('reports every wrong field at once', () => {
    const errors = validateBookingForm({ customerName: '', customerPhone: '123', note: '' });

    expect(Object.keys(errors).sort()).toEqual(['customerName', 'customerPhone']);
  });
});

describe('validatePhone', () => {
  it('accepts a 10-digit number starting with 6 to 9', () => {
    expect(validatePhone('9876543210')).toBeUndefined();
    expect(validatePhone('6000000000')).toBeUndefined();
  });

  it('rejects numbers that are too short or start with a wrong digit', () => {
    expect(validatePhone('98765')).toBeDefined();
    expect(validatePhone('1234567890')).toBeDefined();
    expect(validatePhone('')).toBe('Phone number is required.');
  });
});

describe('validateBookingCode', () => {
  it('accepts 8 characters and rejects other lengths', () => {
    expect(validateBookingCode('K7M2QXTB')).toBeUndefined();
    expect(validateBookingCode('K7M2')).toBeDefined();
    expect(validateBookingCode('')).toBe('Booking code is required.');
  });
});

describe('hasErrors', () => {
  it('is true only when the object has keys', () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ customerName: 'Name is required.' })).toBe(true);
  });
});
