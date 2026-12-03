import { useState } from 'react';
import Icon from './Icon.jsx';
import { getPlaces } from '../api.js';
import { t } from '../strings.js';
import { categoryLabel } from '../lib.js';

// Lets the visitor add any available place to the plan. The server re-checks hours, budget and return time.
export default function AddPlace({ inPlan, onAdd, busy }) {
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState(null);
  const [choice, setChoice] = useState('');
  const [failed, setFailed] = useState(false);

  function toggle(e) {
    const o = e.currentTarget.open;
    setOpen(o);
    if (o && !places) getPlaces().then(setPlaces).catch(() => { setPlaces([]); setFailed(true); });
  }
  const options = (places ?? []).filter((p) => !inPlan.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <details open={open} onToggle={toggle} className="rounded-2xl bg-white p-4 shadow-md ring-1 ring-ink/10">
      <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 text-lg font-extrabold text-sky-dark">
        <Icon name="plus" className="h-5 w-5" /> {t.addPlace}
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-mute">{t.editHelp}</p>
        {!places && <p className="text-sm text-mute">{t.loadingPlaces}</p>}
        {places && !options.length && <p className="text-sm text-mute">{failed ? t.errNetwork : t.noMorePlaces}</p>}
        {options.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="sr-only" htmlFor="add-place">{t.addPlaceChoose}</label>
            <select id="add-place" value={choice} onChange={(e) => setChoice(e.target.value)}
                    className="min-h-[48px] flex-1 rounded-xl border-2 border-ink/20 bg-white px-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">
              <option value="">{t.addPlaceChoose}</option>
              {options.map((p) => <option key={p.id} value={p.id}>{p.name} · {categoryLabel(p.category)}</option>)}
            </select>
            <button type="button" disabled={!choice || busy} onClick={() => { onAdd(choice); setChoice(''); }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-leaf px-5 font-bold text-white hover:bg-leaf/90 disabled:opacity-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-leaf/40">
              <Icon name="plus" className="h-4 w-4" /> {busy ? t.adding : t.addPlaceGo}
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
