import Icon from './Icon.jsx';
import { t } from '../strings.js';
import { formatRange, formatRwf, mapsUrl, themeFor } from '../lib.js';

const YEGO_URL = 'https://apps.apple.com/us/app/id1489275831';

// Illustrated header: category colour, soft diagonal pattern and a large faint icon. No image downloads.
export default function StopCard({ stop, index, onSwap, swapping, readOnly }) {
  const th = themeFor(stop.category);
  return (
    <li className="relative pl-12 sm:pl-14">
      <span aria-hidden="true" className="absolute left-0 top-3 flex h-9 w-9 items-center justify-center rounded-full text-base font-extrabold text-white ring-4 ring-white sm:h-10 sm:w-10"
            style={{ backgroundColor: th.color }}>{index + 1}</span>
      <article className="overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-ink/10">
        <header className="relative overflow-hidden px-4 py-4 text-white"
                style={{ backgroundColor: th.color, backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,.08) 0 10px, transparent 10px 22px)' }}>
          <Icon name={stop.category} className="absolute -right-3 -top-3 h-24 w-24 opacity-20" />
          <p className="relative text-xs font-bold uppercase tracking-wider text-white/90">{th.label}{stop.indoor ? ' · Indoors' : ' · Outdoors'}</p>
          <h3 className="relative mt-0.5 text-xl font-extrabold leading-snug">{stop.name}</h3>
        </header>
        <div className="space-y-3 p-4">
          <dl className="grid grid-cols-2 gap-2 text-center text-sm">
            <div className="rounded-xl p-2" style={{ backgroundColor: th.soft }}>
              <dt className="sr-only">Time</dt>
              <dd className="font-bold">{stop.arrive}–{stop.leave}</dd>
              <dd className="text-xs text-mute">{stop.visit_minutes} {t.min} · {stop.travel_minutes} {t.min} {t.travel}</dd>
            </div>
            <div className="rounded-xl p-2" style={{ backgroundColor: th.soft }}>
              <dt className="sr-only">{t.typicalSpend}</dt>
              <dd className="font-bold">{formatRange(stop.spend_min_rwf, stop.spend_max_rwf)}</dd>
              <dd className="text-xs text-mute">{t.typicalSpend}{stop.spend_verified ? '' : ` (${t.estimateTag})`}</dd>
            </div>
          </dl>
          {stop.spend_note && <p className="text-sm text-mute">{stop.spend_note}</p>}
          {stop.reason && <p>{stop.reason}</p>}
          {stop.sensitive_site && (
            <p className="flex gap-2 rounded-xl bg-sun-soft p-3 text-sm font-semibold ring-1 ring-sun">
              <Icon name="shield" className="mt-0.5 h-5 w-5 shrink-0 text-leaf" /> <span>{t.respectful}</span>
            </p>
          )}
          {stop.tip && <p className="text-sm"><span className="font-bold">{t.tip}:</span> {stop.tip}</p>}
          {stop.phrase_rw && (
            <p className="rounded-xl bg-leaf-soft p-3 text-sm"><span className="font-bold text-leaf">{t.saySo}</span><br /><em className="text-base font-semibold">{stop.phrase_rw}</em> — {stop.phrase_en}</p>
          )}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-sky-soft p-3 text-sm">
            <span className="inline-flex items-center gap-1.5 font-bold text-sky-dark"><Icon name="route" className="h-4 w-4" /> {t.rideFromPrev}</span>
            <span>{t.moto} ~{formatRwf(stop.ride_moto_rwf)}</span>
            <span>{t.taxi} ~{formatRwf(stop.ride_taxi_rwf)}</span>
            <a href={YEGO_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-sky-dark underline">{t.orderRide}</a>
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={mapsUrl(stop)} target="_blank" rel="noopener noreferrer"
               className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-leaf px-4 font-bold text-leaf hover:bg-leaf-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-leaf/40">
              <Icon name="navigate" className="h-4 w-4" /> {t.openMaps}
            </a>
            {!readOnly && (
              <button type="button" onClick={() => onSwap(stop.place_id)} disabled={swapping}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-ink/25 px-4 font-bold text-ink hover:bg-sun-soft disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">
                <Icon name="route" className="h-4 w-4" /> {swapping === stop.place_id ? t.swapping : t.swapStop}
              </button>
            )}
          </div>
        </div>
      </article>
    </li>
  );
}
