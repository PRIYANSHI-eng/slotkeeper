import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FieldError } from '../api/http';
import { BookingForm } from './BookingForm';

function renderForm(onSubmit = vi.fn(), serverErrors: FieldError[] = []) {
  render(
    <BookingForm
      slotLabel="Monday, 14 December 2026 at 9:30 am"
      isSubmitting={false}
      serverErrors={serverErrors}
      onSubmit={onSubmit}
    />,
  );
  return onSubmit;
}

describe('BookingForm', () => {
  it('shows errors and does not submit when the form is empty', async () => {
    const onSubmit = renderForm();

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(screen.getByText('Name is required.')).toBeInTheDocument();
    expect(screen.getByText('Phone number is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits trimmed values when the form is valid', async () => {
    const onSubmit = renderForm();

    await userEvent.type(screen.getByLabelText('Your name'), '  Asha Verma ');
    await userEvent.type(screen.getByLabelText('Mobile number'), '9876543210');
    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      customerName: 'Asha Verma',
      customerPhone: '9876543210',
      note: '',
    });
  });

  it('keeps only digits in the mobile number field', async () => {
    renderForm();

    await userEvent.type(screen.getByLabelText('Mobile number'), '98a7-6b');

    expect(screen.getByLabelText('Mobile number')).toHaveValue('9876');
  });

  it('shows an error sent back by the server next to its field', () => {
    renderForm(vi.fn(), [
      { field: 'customerPhone', message: 'Enter a valid 10-digit mobile number.' },
    ]);

    expect(screen.getByText('Enter a valid 10-digit mobile number.')).toBeInTheDocument();
  });
});
