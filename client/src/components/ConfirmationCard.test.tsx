import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Appointment } from '../api/types';
import { ConfirmationCard } from './ConfirmationCard';

// 10:00 to 10:30 in India (UTC+5:30) on Monday 14 December 2026.
const appointment: Appointment = {
  id: 'a1',
  startTime: '2026-12-14T04:30:00.000Z',
  endTime: '2026-12-14T05:00:00.000Z',
  customerName: 'Meera Iyer',
  customerPhone: '9845012345',
  note: 'Routine check-up',
  status: 'booked',
  bookingCode: 'K7QM2XRD',
  createdAt: '2026-12-12T08:00:00.000Z',
};

/** The card has a link to another page, so it needs a router around it. */
function renderCard(onBookAnother = () => {}, shown: Appointment = appointment) {
  return render(
    <MemoryRouter>
      <ConfirmationCard
        businessName="SlotKeeper Clinic"
        slotMinutes={30}
        appointment={shown}
        dialSlots={[]}
        onBookAnother={onBookAnother}
      />
    </MemoryRouter>,
  );
}

describe('ConfirmationCard', () => {
  it('shows when the visit is, who it is for and the booking code', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'Booking confirmed' })).toBeInTheDocument();
    expect(screen.getByText('Monday, 14 December 2026')).toBeInTheDocument();
    expect(screen.getByText('30-minute visit, until 10:30 am')).toBeInTheDocument();
    expect(screen.getByText('Meera Iyer')).toBeInTheDocument();
    expect(screen.getByText('9845012345')).toBeInTheDocument();
    expect(screen.getByText('Routine check-up')).toBeInTheDocument();
    expect(screen.getByText('K7QM2XRD')).toBeInTheDocument();
  });

  it('moves focus to the heading, so a screen reader announces the result', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'Booking confirmed' })).toHaveFocus();
  });

  it('leaves out the note row when there is no note', () => {
    renderCard(() => {}, { ...appointment, note: '' });

    expect(screen.queryByText('Note')).not.toBeInTheDocument();
  });

  it('links to Google Calendar without any personal details', () => {
    renderCard();

    const href = screen
      .getByRole('link', { name: /add to google calendar/i })
      .getAttribute('href')!;
    expect(href).toContain('calendar.google.com');
    expect(href).not.toContain('Meera');
    expect(href).not.toContain('9845012345');
    expect(href).not.toContain('K7QM2XRD');
  });

  it('links to the "My booking" page', () => {
    renderCard();

    expect(screen.getByRole('link', { name: /manage booking/i })).toHaveAttribute(
      'href',
      '/manage',
    );
  });

  it('calls onBookAnother when "Book another" is clicked', async () => {
    const onBookAnother = vi.fn();
    renderCard(onBookAnother);

    await userEvent.click(screen.getByRole('button', { name: 'Book another' }));

    expect(onBookAnother).toHaveBeenCalledOnce();
  });
});
