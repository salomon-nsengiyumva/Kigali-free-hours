// Calendar export (.ics). Kigali is UTC+2 all year, so local times are converted to UTC stamps.
const pad = (n) => String(n).padStart(2, '0');

export function utcStamp(date, hhmm) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, h - 2, min));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00Z`;
}

const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// RFC 5545: lines should be at most 75 octets; fold longer ones with CRLF + space.
export function fold(line) {
  const out = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 74;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 74) cut--;
    out.push(rest.slice(0, cut));
    rest = ' ' + rest.slice(cut);
  }
  out.push(rest);
  return out.join('\r\n');
}

export function buildIcs(plan, now = new Date()) {
  const date = plan.request.date;
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kigali Free Hours//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  plan.stops.forEach((s, i) => {
    const desc = [s.reason, s.spend_max_rwf ? `Typical spend: ${s.spend_min_rwf}-${s.spend_max_rwf} RWF (estimate)` : '', s.tip ? `Tip: ${s.tip}` : '']
      .filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${plan.id}-${i + 1}@kigali-free-hours`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utcStamp(date, s.arrive)}`,
      `DTEND:${utcStamp(date, s.leave)}`,
      `SUMMARY:${esc(`${i + 1}. ${s.name}`)}`,
      `LOCATION:${esc(s.name)}`,
      `GEO:${s.lat};${s.lng}`,
      `DESCRIPTION:${esc(desc)}`,
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadIcs(plan) {
  const blob = new Blob([buildIcs(plan)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kigali-free-hours-${plan.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// One-event calendar file for the events feed.
export function buildEventIcs(ev, now = new Date()) {
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const [h, m] = ev.start_time.split(':').map(Number);
  const end = ev.end_time ?? `${pad(Math.min(h + 2, 23))}:${pad(m)}`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kigali Free Hours//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${ev.id}@kigali-free-hours`, `DTSTAMP:${stamp}`,
    `DTSTART:${utcStamp(ev.date, ev.start_time)}`, `DTEND:${utcStamp(ev.date, end)}`,
    `SUMMARY:${esc(ev.title)}`, `LOCATION:${esc(ev.venue)}`, `DESCRIPTION:${esc([ev.description, ev.url].filter(Boolean).join('\n'))}`,
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadEventIcs(ev) {
  const blob = new Blob([buildEventIcs(ev)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${ev.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
