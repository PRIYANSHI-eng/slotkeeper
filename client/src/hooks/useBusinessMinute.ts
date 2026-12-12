import { useEffect, useState } from 'react';
import { minuteOfBusinessDay } from '../utils/format';

const REFRESH_MS = 30_000;

function currentMinute(): number {
  return minuteOfBusinessDay(new Date().toISOString());
}

/**
 * The time now in business time, as minutes after midnight, refreshed twice a
 * minute. Before a time is chosen, the dial's shadow shows this, like a clock.
 */
export function useBusinessMinute(): number {
  const [minute, setMinute] = useState(currentMinute);

  useEffect(() => {
    const timer = setInterval(() => setMinute(currentMinute()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return minute;
}
