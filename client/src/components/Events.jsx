import { track } from '../api.js';
import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { getEvents } from '../api.js';
import { downloadEventIcs } from '../ics.js';
import { getLang, t } from '../strings.js';
import { formatRwf } from '../lib.js';

const LOCALE = { en: 'en-GB', fr: 'fr-FR', rw: 'rw-RW' };

// "Happening in Kigali": upcoming events added in the admin page. Hidden when there are none.
export default function Events() {
  const [events, setEvents] = useState([]);
  useEffect(() => { getEvents().then(setEvents).catch(() => setEvents([])); }, []);
  if (!events.length) return null;
  const day = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(LOCALE[getLang()] ?? 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <section aria-labelledby="events-h" className="mt-8 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-ink/10 sm:p-8">
      <h2 id="events-h" className="text-2xl font-extrabold text-sky-dark">{t.eventsTitle}</h2>
      <p className="text-mute">{t.eventsSub}</p>
      <ul className="mt-4 space-y-3">
        {events.map((e) => (
          <li key={e.id} className="rounded-2xl bg-sky-soft p-4">
            <p className="text-xs font-extrabold uppercase tracking-wide text-sky-dark">{day(e.date)} · {e.start_time}{e.end_time ? `–${e.end_time}` : ''} · {t.eventCategories[e.category] ?? e.category}</p>
            <h3 className="mt-0.5 text-lg font-extrabold">{e.title}</h3>
            <p className="text-sm text-mute">{e.venue}{e.price_rwf != null ? ` · ${formatRwf(e.price_rwf)}` : ''}</p>
            {e.description && <p className="mt-1 text-sm">{e.description}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {e.url && (
                <a href={e.url} onClick={() => track('event_click')} target="_blank" rel="noopener noreferrer"
                   className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-dark px-4 font-bold text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/50">
                  <Icon name="navigate" className="h-4 w-4" /> {t.eventMore}
                </a>
              )}
              <button type="button" onClick={() => downloadEventIcs(e)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-sky-dark px-4 font-bold text-sky-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/50">
                <Icon name="clock" className="h-4 w-4" /> {t.eventCalendar}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
