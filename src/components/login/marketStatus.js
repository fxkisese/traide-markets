/**
 * Nairobi Securities Exchange session status for the sign-in screen.
 * Regular hours: Monday-Friday 09:30-15:00 East Africa Time (UTC+3, no daylight saving).
 * Public holidays are not known here, so the text says "regular hours" where it matters.
 */
const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 15 * 60;
const EAT_OFFSET_MIN = 180;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const span = (mins) => {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
};

/** { state: 'open' | 'pre' | 'closed', label, detail } */
export function nseStatus(now = new Date()) {
  const eat = new Date(now.getTime() + EAT_OFFSET_MIN * 60_000); // read with getUTC* = Nairobi wall clock
  const day = eat.getUTCDay();
  const mins = eat.getUTCHours() * 60 + eat.getUTCMinutes() + eat.getUTCSeconds() / 60;
  const weekday = day >= 1 && day <= 5;

  if (weekday && mins >= OPEN_MIN && mins < CLOSE_MIN) {
    return { state: 'open', label: 'NSE open', detail: `closes in ${span(CLOSE_MIN - mins)}` };
  }
  if (weekday && mins < OPEN_MIN) {
    return { state: 'pre', label: 'NSE pre-open', detail: `opens in ${span(OPEN_MIN - mins)}` };
  }
  // Next weekday's open.
  let ahead = 1;
  while (((day + ahead) % 7 === 0) || ((day + ahead) % 7 === 6)) ahead++;
  const next = ahead === 1 ? 'tomorrow' : DAYS[(day + ahead) % 7];
  return { state: 'closed', label: 'NSE closed', detail: `opens ${next} 09:30 EAT` };
}

/** "Good morning" etc. by the device's local time. */
export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
