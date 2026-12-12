/**
 * Builds an "Add to Google Calendar" link for an appointment.
 * Only the title and the times go into the link - never the customer's
 * name, phone number or booking code.
 */

/** "2026-12-14T04:00:00.000Z" -> "20261214T040000Z" (the format Google expects). */
function toCalendarStamp(isoDateTime: string): string {
  return new Date(isoDateTime)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export function buildGoogleCalendarUrl(event: {
  title: string;
  startTime: string;
  endTime: string;
}): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toCalendarStamp(event.startTime)}/${toCalendarStamp(event.endTime)}`,
  });

  return `https://calendar.google.com/calendar/render?${params}`;
}
