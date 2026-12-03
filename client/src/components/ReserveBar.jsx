import { track } from '../api.js';
import { useState } from 'react';
import Icon from './Icon.jsx';
import { t } from '../strings.js';
import { fill } from '../lib.js';

const RESERVABLE = new Set(['food', 'entertainment', 'nightlife']);

// Reserve or order. No payments here: the venue confirms price and availability.
// Call / WhatsApp / Order show only when places.json has a checked number or link. Every stop can still
// copy or send a ready-written booking message, so the feature works before any numbers are added.
export default function ReserveBar({ stop, request }) {
  const [copied, setCopied] = useState(false);
  if (!RESERVABLE.has(stop.category) && !stop.booking_needed) return null;

  const msg = fill(t.reserveMsg, { name: stop.name, date: request?.date ?? '', time: stop.arrive, people: request?.people ?? 1 });
  const btn = 'inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40 ';
  const outline = btn + 'border-2 border-sky-dark text-sky-dark hover:bg-sky-soft';

  async function copy() {
    try { await navigator.clipboard.writeText(msg); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* clipboard blocked */ }
  }

  return (
    <section className="space-y-2 rounded-xl bg-sky-soft p-3 print:hidden" aria-label={t.reserveTitle}>
      <h4 className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-sky-dark">
        <Icon name="clock" className="h-4 w-4" /> {t.reserveTitle}
        {stop.booking_needed && <span className="rounded-full bg-sun px-2 py-0.5 text-xs font-bold text-ink">{t.bookingNeeded}</span>}
      </h4>
      <div className="flex flex-wrap gap-2">
        {stop.whatsapp && (
          <a className={btn + 'bg-leaf text-white hover:bg-leaf/90'} target="_blank" rel="noopener noreferrer"
             onClick={() => track('reserve_click', stop.place_id)} href={`https://wa.me/${stop.whatsapp}?text=${encodeURIComponent(msg)}`}>{t.whatsappReserve}</a>
        )}
        {stop.phone && <a className={outline} onClick={() => track('reserve_click', stop.place_id)} href={`tel:${stop.phone}`}>{t.callPlace}</a>}
        {stop.order_url && <a className={outline} onClick={() => track('reserve_click', stop.place_id)} target="_blank" rel="noopener noreferrer" href={stop.order_url}>{t.orderFood}</a>}
        {!stop.whatsapp && (
          <a className={outline} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msg)}`}>{t.whatsappSend}</a>
        )}
        <button type="button" onClick={copy} className={outline}>{copied ? t.messageCopied : t.copyMessage}</button>
      </div>
      <p className="text-xs text-mute">{t.reserveHint}</p>
    </section>
  );
}
