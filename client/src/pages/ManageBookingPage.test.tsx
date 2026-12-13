import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http';
import { lookupBooking } from '../api/publicApi';
import type { Appointment } from '../api/types';
import { ManageBookingPage } from './ManageBookingPage';

// Replace the API module, so no request is sent and each test decides the answer.
vi.mock('../api/publicApi', () => ({
  lookupBooking: vi.fn(),
  cancelBooking: vi.fn(),
}));

// 10:00 to 10:30 in India (UTC+5:30) on Monday 14 December 2026.
const appointment: Appointment = {
  id: 'a1',
  startTime: '2026-12-14T04:30:00.000Z',
  endTime: '2026-12-14T05:00:00.000Z',
  customerName: 'Asha Verma',
  customerPhone: '9876543210',
  note: '',
  status: 'booked',
  bookingCode: 'K7M2QXTB',
  createdAt: '2026-12-12T08:00:00.000Z',
};

/** The page reads the router's location, so it needs a router around it. */
function renderPage() {
  return render(
    <MemoryRouter>
      <ManageBookingPage />
    </MemoryRouter>,
  );
}

async function fillAndSubmit(bookingCode: string, phone: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Booking code'), bookingCode);
  await user.type(screen.getByLabelText('Mobile number'), phone);
  await user.click(screen.getByRole('button', { name: 'Find booking' }));
}

describe('ManageBookingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows validation errors when the form is submitted empty', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Find booking' }));

    expect(screen.getByText('Booking code is required.')).toBeInTheDocument();
    expect(screen.getByText('Phone number is required.')).toBeInTheDocument();
    // Nothing is sent to the server while the form has errors.
    expect(lookupBooking).not.toHaveBeenCalled();
  });

  it('shows the booking after a successful lookup', async () => {
    vi.mocked(lookupBooking).mockResolvedValue(appointment);
    renderPage();
    await fillAndSubmit('K7M2QXTB', '9876543210');

    expect(await screen.findByText('Asha Verma')).toBeInTheDocument();
    expect(screen.getByText('K7M2QXTB')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel appointment' })).toBeInTheDocument();
    expect(lookupBooking).toHaveBeenCalledWith({
      bookingCode: 'K7M2QXTB',
      customerPhone: '9876543210',
    });
  });

  it('shows the not-found message when no booking matches', async () => {
    vi.mocked(lookupBooking).mockRejectedValue(
      new ApiError(404, 'NOT_FOUND', 'No booking matches that code and phone number.'),
    );
    renderPage();
    await fillAndSubmit('K7M2QXTB', '9000000000');

    expect(
      await screen.findByText('No booking matches that code and phone number.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel appointment' })).not.toBeInTheDocument();
  });
});
