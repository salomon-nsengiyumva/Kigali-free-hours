import { useState } from 'react';
import Chip from './Chip.jsx';
import Icon from './Icon.jsx';
import { t, budgetPresets, interestOptions, getLang } from '../strings.js';
import { timeOptions, defaultWindow, today, windowError, themeFor, toRwf, toMin, fromMin, formatRwf, usdHint } from '../lib.js';

const TIMES = timeOptions();
const MY_LOCATION = '__my_location__';

function Step({ n, title, children }) {
  return (
    <section>
      <h3 className="mb-3 flex items-center gap-3 text-lg font-bold text-ink">
        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-sun text-base font-extrabold text-ink">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function ChipRow({ legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip key={o.id} selected={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}{o.hint ? <span className="font-normal opacity-80">({o.hint})</span> : null}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export default function PlanForm({ startPoints, onSubmit, busy, error }) {
  const win = defaultWindow();
  const [date, setDate] = useState(today());
  const [start, setStart] = useState(win.start);
  const [end, setEnd] = useState(win.end);
  const [startPoint, setStartPoint] = useState('kcc');
  const [endPoint, setEndPoint] = useState('kcc');
  const [coords, setCoords] = useState(null);
  const [locMsg, setLocMsg] = useState('');
  const [amount, setAmount] = useState('25000');
  const [currency, setCurrency] = useState('RWF');
  const [interests, setInterests] = useState([]);
  const [who, setWho] = useState('solo');
  const [pace, setPace] = useState('balanced');
  const [food, setFood] = useState('none');
  const [people, setPeople] = useState('1');
  const [layover, setLayover] = useState(false);
  const [flight, setFlight] = useState('18:00');
  const [bufferMin, setBufferMin] = useState('180');
  const [busyBlocks, setBusyBlocks] = useState([]);
  const [localError, setLocalError] = useState('');

  const toggle = (id) =>
    setInterests((cur) => (cur.includes(id) ? cur.filter((i) => i !== id) : cur.length < 4 ? [...cur, id] : cur));

  function useMyLocation() {
    if (!navigator.geolocation) return setLocMsg(t.locationDenied);
    setLocMsg(t.locating);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStartPoint(MY_LOCATION);
        setLocMsg('');
      },
      () => setLocMsg(t.locationDenied),
      { timeout: 8000 },
    );
  }

  const addBusy = () => setBusyBlocks((b) => (b.length < 3 ? [...b, { start_time: start, end_time: TIMES[Math.min(TIMES.indexOf(start) + 4, TIMES.length - 1)] }] : b));
  const setBusy = (i, k, v) => setBusyBlocks((b) => b.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const rwf = toRwf(amount, currency);
  // Layover: the free window ends at (flight time - check-in buffer), at most 6 hours after you start.
  const layoverEnd = fromMin(Math.min(toMin(flight) - Number(bufferMin), toMin(start) + 360));
  const hasAirport = startPoints.some((s) => s.id === 'airport');
  function toggleLayover(on) {
    setLayover(on);
    if (on && hasAirport) { setEndPoint('airport'); setStartPoint((cur) => (cur === 'kcc' ? 'airport' : cur)); }
  }

  // One tap: a sample day (next weekday, 10:00 to 16:00, 50,000 RWF, culture + art + food) so anyone can see the whole flow.
  function runDemo() {
    const d = new Date();
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
    const p2 = (n) => String(n).padStart(2, '0');
    onSubmit({ date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, start_time: '10:00', end_time: '16:00', start_point: 'kcc', end_point: 'kcc',
      budget_rwf: 50000, interests: ['culture', 'art', 'food'], who: 'colleagues', pace: 'balanced', food: 'none', busy: [], people: 3, lang: getLang() });
  }

  function submit(e) {
    e.preventDefault();
    const endTime = layover ? layoverEnd : end;
    if (layover && (!hasAirport || toMin(layoverEnd) - toMin(start) < 30)) return setLocalError(t.errLayover);
    if (windowError(start, endTime)) return setLocalError(t.errWindow);
    if (rwf === null) return setLocalError(t.errBudget);
    if (!interests.length) return setLocalError(t.errInterests);
    for (const b of busyBlocks) {
      if (toMin(b.end_time) <= toMin(b.start_time) || toMin(b.start_time) < toMin(start) || toMin(b.end_time) > toMin(endTime))
        return setLocalError(t.errFixed);
    }
    setLocalError('');
    const body = { date, start_time: start, end_time: endTime, end_point: layover ? 'airport' : endPoint, budget_rwf: rwf, interests, who, pace, food, busy: busyBlocks,
      people: Math.min(20, Math.max(1, parseInt(people, 10) || 1)), lang: getLang() };
    if (layover) body.layover = { flight_time: flight, buffer_min: Number(bufferMin) };
    if (startPoint === MY_LOCATION && coords) body.start_coords = coords;
    else body.start_point = startPoint === MY_LOCATION ? 'kcc' : startPoint;
    onSubmit(body);
  }

  const field = 'mt-1 w-full min-h-[48px] rounded-xl border-2 border-ink/20 bg-white px-3 py-2 text-base focus:border-sky-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40';
  const label = 'block text-sm font-semibold text-ink';
  const shown = localError || error;

  return (
    <form onSubmit={submit} className="space-y-7 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-ink/10 sm:p-8" noValidate>
      <section className="rounded-2xl bg-sun-soft p-4 ring-1 ring-sun">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-bold text-ink">
          <input type="checkbox" className="h-5 w-5 accent-leaf" checked={layover} onChange={(e) => toggleLayover(e.target.checked)} />
          <Icon name="route" className="h-5 w-5 text-leaf" /> {t.layoverToggle}
        </label>
        {layover && (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={label}>{t.flightTime}
              <select className={field} value={flight} onChange={(e) => setFlight(e.target.value)}>{TIMES.map((x) => <option key={x}>{x}</option>)}</select>
            </label>
            <label className={label}>{t.flightBuffer}
              <select className={field} value={bufferMin} onChange={(e) => setBufferMin(e.target.value)}>
                {t.flightBufferOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
            <p className="text-sm text-mute sm:col-span-2">{t.layoverHelp} ({t.until} {layoverEnd})</p>
          </div>
        )}
      </section>

      <Step n="1" title={t.stepWhen}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className={label}>{t.date}
            <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label className={label}>{t.from}
            <select className={field} value={start} onChange={(e) => setStart(e.target.value)}>
              {TIMES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          {!layover && (
            <label className={label}>{t.until}
              <select className={field} value={end} onChange={(e) => setEnd(e.target.value)}>
                {TIMES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
          )}
        </div>
      </Step>

      <Step n="2" title={t.stepWhere}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>{t.startPoint}
              <select className={field} value={startPoint} onChange={(e) => setStartPoint(e.target.value)}>
                {coords && <option value={MY_LOCATION}>{t.myLocation}</option>}
                {startPoints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={useMyLocation} className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-sky-dark underline-offset-2 hover:underline focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">
              <Icon name="location" className="h-4 w-4" /> {t.useLocation}
            </button>
            {locMsg && <p role="status" className="text-sm text-mute">{locMsg}</p>}
          </div>
          <label className={label}>{t.endPoint}
            <select className={field} value={endPoint} onChange={(e) => setEndPoint(e.target.value)}>
              {startPoints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
      </Step>

      <Step n="3" title={t.stepBudget}>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className={label}>{t.budgetAmount}
            <input type="text" inputMode="numeric" className={field} value={amount} onChange={(e) => setAmount(e.target.value)} aria-describedby="budget-help" />
          </label>
          <label className={label}>{t.currency}
            <select className={field} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option>RWF</option><option>USD</option>
            </select>
          </label>
        </div>
        <p className="mt-1 text-sm font-semibold text-sky-dark" aria-live="polite">
          {rwf === null ? '' : currency === 'USD' ? `≈ ${formatRwf(rwf)}` : `${formatRwf(rwf)} ${usdHint(rwf)}`}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {budgetPresets.map((b) => (
            <Chip key={b.rwf} icon="wallet" selected={currency === 'RWF' && rwf === b.rwf} onClick={() => { setCurrency('RWF'); setAmount(String(b.rwf)); }}>
              {b.label}
            </Chip>
          ))}
        </div>
        <p id="budget-help" className="mt-2 text-sm text-mute">{t.budgetHelp}</p>
      </Step>

      <Step n="4" title={t.stepInterests}>
        <fieldset>
          <legend className="sr-only">{t.interests}</legend>
          <div className="flex flex-wrap gap-2">
            {interestOptions.map((i) => (
              <Chip key={i.id} icon={i.id} color={themeFor(i.id).color} selected={interests.includes(i.id)}
                    disabled={!interests.includes(i.id) && interests.length >= 4} onClick={() => toggle(i.id)}>
                {i.label}
              </Chip>
            ))}
          </div>
          <p className="mt-2 text-sm text-mute">{t.interests}</p>
        </fieldset>
      </Step>

      <details className="rounded-2xl border-2 border-ink/10 p-4">
        <summary className="min-h-[44px] cursor-pointer text-lg font-bold text-ink">{t.fineTune}</summary>
        <div className="mt-4 space-y-5">
          <ChipRow legend={t.who} options={t.whoOptions} value={who} onChange={setWho} />
          <label className={label + ' max-w-[10rem]'}>{t.people}
            <input type="number" min="1" max="20" inputMode="numeric" className={field} value={people} onChange={(e) => setPeople(e.target.value)} />
          </label>
          <ChipRow legend={t.pace} options={t.paceOptions} value={pace} onChange={setPace} />
          <div>
            <ChipRow legend={t.foodNeeds} options={t.foodOptions} value={food} onChange={setFood} />
            {food !== 'none' && <p className="mt-2 text-sm text-mute">{t.halalNote}</p>}
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">{t.fixed}</p>
            {busyBlocks.map((b, i) => (
              <div key={i} className="mb-2 flex flex-wrap items-end gap-2">
                <label className={label}>{t.fixedFrom}
                  <select className={field} value={b.start_time} onChange={(e) => setBusy(i, 'start_time', e.target.value)}>{TIMES.map((x) => <option key={x}>{x}</option>)}</select>
                </label>
                <label className={label}>{t.fixedTo}
                  <select className={field} value={b.end_time} onChange={(e) => setBusy(i, 'end_time', e.target.value)}>{TIMES.map((x) => <option key={x}>{x}</option>)}</select>
                </label>
                <button type="button" onClick={() => setBusyBlocks((cur) => cur.filter((_, j) => j !== i))} className="min-h-[48px] rounded-xl px-3 text-sm font-bold text-sky-dark underline focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">{t.removeFixed}</button>
              </div>
            ))}
            {busyBlocks.length < 3 && (
              <button type="button" onClick={addBusy} className="min-h-[44px] rounded-xl border-2 border-dashed border-sky-dark/50 px-4 text-sm font-bold text-sky-dark hover:bg-sky-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">+ {t.addFixed}</button>
            )}
          </div>
        </div>
      </details>

      {shown && <p role="alert" className="rounded-xl bg-sun-soft p-3 text-sm font-semibold text-ink ring-1 ring-sun">{shown}</p>}

      <button type="submit" disabled={busy} className="flex w-full min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-leaf px-6 py-3 text-lg font-extrabold text-white shadow-lg hover:bg-leaf/90 disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-leaf/40">
        <Icon name="sparkle" className="h-5 w-5" /> {t.planButton}
      </button>
      <button type="button" onClick={runDemo} disabled={busy}
              className="mt-3 w-full min-h-[48px] rounded-xl border-2 border-sky-dark px-5 font-bold text-sky-dark hover:bg-sun-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40 disabled:opacity-60">
        {t.tryDemo}
      </button>
    </form>
  );
}
