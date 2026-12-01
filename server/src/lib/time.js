export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function toMin(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fromMin(min) {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

// date is YYYY-MM-DD; parsed as UTC so the weekday never shifts with server timezone.
export function dayKey(date) {
  return DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

// Can the place be visited for `visitMin` minutes starting at `arriveMin` on `day`?
// A place's hours are a single [open, close] pair per day; null means closed.
export function isOpenFor(place, day, arriveMin, visitMin) {
  const h = place.opening_hours?.[day];
  if (!h) return false;
  return arriveMin >= toMin(h[0]) && arriveMin + visitMin <= toMin(h[1]);
}
