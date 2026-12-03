import { useState } from 'react';
import Icon from './Icon.jsx';
import { t } from '../strings.js';
import ReserveBar from './ReserveBar.jsx';
import { imgSrc } from '../api.js';
import { track } from '../api.js';
import { categoryLabel, fill, formatRange, formatRwf, mapsUrl, placeUrl, themeFor } from '../lib.js';

const YEGO_URL = 'https://apps.apple.com/us/app/id1489275831';

const ghost = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border-2 border-ink/25 px-3 font-bold text-ink hover:bg-sun-soft disabled:opacity-40 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40';

// Header: the place photo when there is one (your own file or a link), otherwise a category-colour illustration.
export default function StopCard({ stop, index, last, request, onSwap, onRemove, onMove, swapping, busy, readOnly }) {
  const th = themeFor(stop.category);
  const [imgOk, setImgOk] = useState(true);
  const photo = stop.image_url && imgOk;
  return (
    <li className="relative pl-12 sm:pl-14">
      <span aria-hidden="true" className="absolute left-0 top-3 flex h-9 w-9 items-center justify-center rounded-full text-base font-extrabold text-white ring-4 ring-white sm:h-10 sm:w-10"
            style={{ backgroundColor: th.color }}>{index + 1}</span>
      <article className="overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-ink/10">
        <header className={'relative overflow-hidden px-4 py-4 text-white ' + (photo ? 'flex min-h-[9.5rem] flex-col justify-end' : '')}
                style={{ backgroundColor: th.color, backgroundImage: photo ? undefined : 'repeating-linear-gradient(135deg, rgba(255,255,255,.08) 0 10px, transparent 10px 22px)' }}>
          {photo ? (
            <>
              <img src={imgSrc(stop.image_url)} alt={fill(t.photoOf, { name: stop.name })} loading="lazy" onError={() => setImgOk(false)}
                   className="absolute inset-0 h-full w-full object-cover" />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            </>
          ) : (
            <Icon name={stop.category} className="absolute -right-3 -top-3 h-24 w-24 opacity-20" />
          )}
          <p className="relative text-xs font-bold uppercase tracking-wider text-white/90">{categoryLabel(stop.category)} · {stop.indoor ? t.indoors : t.outdoors}</p>
          <h3 className="relative mt-0.5 text-xl font-extrabold leading-snug">{stop.name}</h3>
          <p className={'relative mt-1 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ' + (stop.verified_at ? 'bg-white text-leaf' : 'bg-sun text-ink')}>
            <Icon name="shield" className="h-3.5 w-3.5" /> {stop.verified_at ? fill(t.verifiedOn, { date: stop.verified_at }) : t.notVerified}
          </p>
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
            <a href={YEGO_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center font-bold text-sky-dark underline">{t.orderRide}</a>
          </p>
          <ReserveBar stop={stop} request={request} />
          <div className="flex flex-wrap gap-2">
            <a href={placeUrl(stop)} onClick={() => track('photos_click', stop.place_id)} target="_blank" rel="noopener noreferrer"
               className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-leaf px-4 font-bold text-white hover:bg-leaf/90 focus:outline-none focus-visible:ring-4 focus-visible:ring-leaf/40">
              <Icon name="image" className="h-4 w-4" /> {t.seePhotos}
            </a>
            <a href={mapsUrl(stop)} onClick={() => track('maps_click', stop.place_id)} target="_blank" rel="noopener noreferrer"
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
          {!readOnly && (
            <div className="flex flex-wrap gap-2 border-t border-ink/10 pt-3 print:hidden" role="group" aria-label={`${t.editTitle}: ${stop.name}`}>
              <button type="button" className={ghost} disabled={busy || index === 0} onClick={() => onMove(stop.place_id, 'up')} aria-label={`${t.moveUp}: ${stop.name}`}>
                <Icon name="up" className="h-4 w-4" /> <span className="hidden sm:inline">{t.moveUp}</span>
              </button>
              <button type="button" className={ghost} disabled={busy || last} onClick={() => onMove(stop.place_id, 'down')} aria-label={`${t.moveDown}: ${stop.name}`}>
                <Icon name="down" className="h-4 w-4" /> <span className="hidden sm:inline">{t.moveDown}</span>
              </button>
              <button type="button" className={ghost + ' text-[#9B2C2C]'} disabled={busy} onClick={() => onRemove(stop.place_id)} aria-label={`${t.removeStop}: ${stop.name}`}>
                <Icon name="trash" className="h-4 w-4" /> {t.removeStop}
              </button>
            </div>
          )}
        </div>
      </article>
    </li>
  );
}
