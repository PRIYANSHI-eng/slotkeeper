import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { DaySlots } from '../api/types';
import { SlotGrid } from './SlotGrid';

/**
 * Component tests render a component into a fake page and use it the way a
 * person would: find a button by its text, click it, check what happened.
 */

const day: DaySlots = {
  date: '2026-12-14',
  slotMinutes: 30,
  closedReason: null,
  slots: [
    // 09:00 IST (free) and 09:30 IST (taken)
    { startTime: '2026-12-14T03:30:00.000Z', endTime: '2026-12-14T04:00:00.000Z', available: true },
    {
      startTime: '2026-12-14T04:00:00.000Z',
      endTime: '2026-12-14T04:30:00.000Z',
      available: false,
    },
  ],
};

describe('SlotGrid', () => {
  it('enables free slots and disables taken ones', () => {
    render(<SlotGrid day={day} selectedStartTime={null} onSelect={() => {}} />);

    expect(screen.getByRole('button', { name: /9:00 am/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /9:30 am/i })).toBeDisabled();
    expect(screen.getByText(/1 free slot/)).toBeInTheDocument();
  });

  it('reports the start time of the slot that was clicked', async () => {
    const onSelect = vi.fn();
    render(<SlotGrid day={day} selectedStartTime={null} onSelect={onSelect} />);

    await userEvent.click(screen.getByRole('button', { name: /9:00 am/i }));

    expect(onSelect).toHaveBeenCalledWith('2026-12-14T03:30:00.000Z');
  });

  it('marks the selected slot as pressed', () => {
    render(<SlotGrid day={day} selectedStartTime="2026-12-14T03:30:00.000Z" onSelect={() => {}} />);

    expect(screen.getByRole('button', { name: /9:00 am/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('explains a holiday instead of showing slots', () => {
    render(
      <SlotGrid
        day={{ ...day, closedReason: 'holiday', slots: [] }}
        selectedStartTime={null}
        onSelect={() => {}}
      />,
    );

    expect(screen.getByText(/closed on this date for a holiday/i)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says when every slot is taken', () => {
    const fullDay = { ...day, slots: day.slots.map((slot) => ({ ...slot, available: false })) };
    render(<SlotGrid day={fullDay} selectedStartTime={null} onSelect={() => {}} />);

    expect(screen.getByText(/no free slots are left/i)).toBeInTheDocument();
  });
});
