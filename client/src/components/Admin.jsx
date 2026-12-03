import { useEffect, useMemo, useState } from 'react';
import { admin, imgSrc } from '../api.js';

// Owner page at /admin. English only on purpose: it is a working tool, not part of the visitor app.
const CATEGORIES = ['culture', 'art', 'food', 'market', 'nature', 'nightlife', 'entertainment'];
const EVENT_CATEGORIES = ['music', 'sport', 'festival', 'comedy', 'culture', 'family', 'other'];
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const SUITS = ['solo', 'colleagues', 'family'];
const KEY = 'kfh-admin-pw';
const today = () => new Date().toISOString().slice(0, 10);
const levelOf = (n) => (n === 0 ? 'free' : n < 10000 ? 'low' : n <= 30000 ? 'medium' : 'high');
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

const blankPlace = () => ({
  id: '', name: '', category: 'culture', tags: [], description: '', neighborhood: '', lat: -1.95, lng: 30.06,
  visit_min: 45, visit_max: 90, price_rwf: 0, budget_level: 'free',
  opening_hours: Object.fromEntries(DAYS.map((d) => [d, ['09:00', '17:00']])), closed_note: '',
  booking_needed: false, sensitive_site: false, tip: '', phrase_rw: 'Murakoze', phrase_en: 'Thank you',
  image_url: null, google_maps_url: null, phone: null, whatsapp: null, order_url: null,
  verified_at: null, active: false, spend_min_rwf: 0, spend_max_rwf: 0, spend_note: '', spend_verified: false,
  indoor: true, suits: [...SUITS],
});
const blankEvent = () => ({ title: '', category: 'music', venue: '', date: today(), start_time: '19:00', end_time: '22:00', price_rwf: null, url: null, description: '', active: true });

const input = 'mt-1 w-full min-h-[44px] rounded-lg border-2 border-ink/20 bg-white px-3 py-2 focus:border-sky-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40';
const btn = 'inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40 disabled:opacity-50 ';
const primary = btn + 'bg-sky-dark text-white hover:bg-sky-dark/90';
const outline = btn + 'border-2 border-sky-dark text-sky-dark hover:bg-sky-soft';

function Field({ label, children, className = '' }) {
  return <label className={'block text-sm font-semibold text-ink ' + className}>{label}{children}</label>;
}
const num = (v) => (v === '' || v == null ? 0 : Number(v));
const orNull = (v) => (v === '' ? null : v);

function Login({ onLogin, error }) {
  const [pw, setPw] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onLogin(pw); }} className="mx-auto mt-16 max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-ink/10">
      <h1 className="text-2xl font-extrabold text-sky-dark">Owner login</h1>
      <Field label="Admin password"><input type="password" autoComplete="current-password" className={input} value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      {error && <p role="alert" className="rounded-lg bg-sun-soft p-3 text-sm font-semibold ring-1 ring-sun">{error}</p>}
      <button className={primary + ' w-full'} type="submit">Log in</button>
    </form>
  );
}

function PlaceEditor({ api, place, isNew, onSaved, onCancel }) {
  const [p, setP] = useState(place);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const set = (k, v) => setP((cur) => ({ ...cur, [k]: v }));
  const hours = (d, i, v) => setP((cur) => ({ ...cur, opening_hours: { ...cur.opening_hours, [d]: cur.opening_hours[d] ? Object.assign([...cur.opening_hours[d]], { [i]: v }) : null } }));

  async function save(next = p) {
    setBusy(true); setMsg('');
    const body = { ...next, id: isNew ? slug(next.name) : next.id, budget_level: levelOf(num(next.price_rwf)),
      lat: num(next.lat), lng: num(next.lng), price_rwf: num(next.price_rwf), spend_min_rwf: num(next.spend_min_rwf), spend_max_rwf: num(next.spend_max_rwf),
      visit_min: num(next.visit_min), visit_max: num(next.visit_max), image_url: orNull(next.image_url), google_maps_url: orNull(next.google_maps_url),
      phone: orNull(next.phone), whatsapp: orNull(next.whatsapp), order_url: orNull(next.order_url) };
    try {
      const saved = await (isNew ? api.createPlace(body) : api.savePlace(body));
      setP(saved); setMsg('Saved.'); onSaved(saved);
    } catch (e) { setMsg(e.message || 'Could not save.'); } finally { setBusy(false); }
  }

  function markVerified() {
    const next = { ...p, verified_at: today(), spend_verified: true, active: true };
    setP(next); setConfirm(false); save(next);
  }

  async function photo(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setMsg('Photo must be under 2 MB. Resize it first.');
    if (isNew) return setMsg('Save the place first, then add a photo.');
    setBusy(true); setMsg('');
    try {
      const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
      const saved = await api.uploadPhoto(p.id, data);
      setP(saved); onSaved(saved); setMsg('Photo uploaded.');
    } catch (err) { setMsg(err.message || 'Upload failed.'); } finally { setBusy(false); e.target.value = ''; }
  }

  return (
    <div className="space-y-4 rounded-2xl bg-white p-4 shadow-md ring-1 ring-ink/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-extrabold">{isNew ? 'New place' : p.name}</h3>
        <button className={outline} onClick={onCancel} type="button">Close</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className={input} value={p.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Category">
          <select className={input} value={p.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Neighbourhood"><input className={input} value={p.neighborhood} onChange={(e) => set('neighborhood', e.target.value)} /></Field>
        <Field label="Google Maps link (Share, Copy link)"><input className={input} placeholder="https://maps.app.goo.gl/..." value={p.google_maps_url ?? ''} onChange={(e) => set('google_maps_url', e.target.value)} /></Field>
        <Field label="Latitude"><input className={input} inputMode="decimal" value={p.lat} onChange={(e) => set('lat', e.target.value)} /></Field>
        <Field label="Longitude"><input className={input} inputMode="decimal" value={p.lng} onChange={(e) => set('lng', e.target.value)} /></Field>
        <Field label="Short description (max 200 characters)" className="sm:col-span-2"><textarea className={input} rows="2" maxLength="200" value={p.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <Field label="Tip for visitors" className="sm:col-span-2"><input className={input} value={p.tip} onChange={(e) => set('tip', e.target.value)} /></Field>
      </div>

      <fieldset className="rounded-xl border-2 border-ink/10 p-3">
        <legend className="px-1 text-sm font-extrabold">Opening hours (checked on Google Maps or by phone)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {DAYS.map((d) => {
            const h = p.opening_hours[d];
            return (
              <div key={d} className="flex items-center gap-2">
                <span className="w-10 font-bold uppercase">{d}</span>
                <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={!h} onChange={(e) => setP((c) => ({ ...c, opening_hours: { ...c.opening_hours, [d]: e.target.checked ? null : ['09:00', '17:00'] } }))} /> closed</label>
                {h && (<>
                  <input aria-label={`${d} opens`} type="time" className={input + ' !mt-0 !w-auto'} value={h[0]} onChange={(e) => hours(d, 0, e.target.value)} />
                  <input aria-label={`${d} closes`} type="time" className={input + ' !mt-0 !w-auto'} value={h[1]} onChange={(e) => hours(d, 1, e.target.value)} />
                </>)}
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Entry price (RWF)"><input className={input} inputMode="numeric" value={p.price_rwf} onChange={(e) => set('price_rwf', e.target.value)} /></Field>
        <Field label="Typical spend from (RWF)"><input className={input} inputMode="numeric" value={p.spend_min_rwf} onChange={(e) => set('spend_min_rwf', e.target.value)} /></Field>
        <Field label="Typical spend to (RWF)"><input className={input} inputMode="numeric" value={p.spend_max_rwf} onChange={(e) => set('spend_max_rwf', e.target.value)} /></Field>
        <Field label="Visit time min (minutes)"><input className={input} inputMode="numeric" value={p.visit_min} onChange={(e) => set('visit_min', e.target.value)} /></Field>
        <Field label="Visit time max (minutes)"><input className={input} inputMode="numeric" value={p.visit_max} onChange={(e) => set('visit_max', e.target.value)} /></Field>
        <Field label="Price note"><input className={input} value={p.spend_note} onChange={(e) => set('spend_note', e.target.value)} /></Field>
        <Field label="Phone (+250...)"><input className={input} inputMode="tel" placeholder="+250788123456" value={p.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="WhatsApp (digits only)"><input className={input} inputMode="numeric" placeholder="250788123456" value={p.whatsapp ?? ''} onChange={(e) => set('whatsapp', e.target.value)} /></Field>
        <Field label="Menu or order link (https)"><input className={input} placeholder="https://..." value={p.order_url ?? ''} onChange={(e) => set('order_url', e.target.value)} /></Field>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.indoor} onChange={(e) => set('indoor', e.target.checked)} /> Indoors</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.booking_needed} onChange={(e) => set('booking_needed', e.target.checked)} /> Booking recommended</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={p.sensitive_site} onChange={(e) => set('sensitive_site', e.target.checked)} /> Memorial or sensitive site</label>
        {SUITS.map((s) => (
          <label key={s} className="flex items-center gap-2"><input type="checkbox" checked={p.suits.includes(s)} onChange={(e) => set('suits', e.target.checked ? [...p.suits, s] : p.suits.filter((x) => x !== s))} /> Suits {s}</label>
        ))}
      </div>

      <div className="space-y-2 rounded-xl bg-sun-soft p-3 ring-1 ring-sun">
        <p className="font-bold">Photo</p>
        {p.image_url && <img src={imgSrc(p.image_url)} alt="" className="h-32 rounded-lg object-cover" />}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={photo} disabled={busy} aria-label="Upload a photo" />
        <p className="text-xs text-mute">Only photos you took or have permission to use. JPEG, PNG or WebP under 2 MB.</p>
      </div>

      <div className="space-y-2 rounded-xl bg-leaf-soft p-3 ring-1 ring-leaf/30">
        <p className="font-bold">Status: {p.active ? `Live (verified ${p.verified_at ?? '?'})` : 'Not live (hidden from visitors)'}</p>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} /> I checked the hours, price and location on Google Maps or by phone.</label>
        <div className="flex flex-wrap gap-2">
          <button className={btn + 'bg-leaf text-white hover:bg-leaf/90'} disabled={!confirm || busy} onClick={markVerified} type="button">Mark verified today and make live</button>
          {p.active && <button className={outline} disabled={busy} type="button" onClick={() => { const n = { ...p, active: false }; setP(n); save(n); }}>Hide from visitors</button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className={primary} disabled={busy} onClick={() => save()} type="button">{busy ? 'Saving…' : 'Save changes'}</button>
        {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      </div>
    </div>
  );
}

function PlacesTab({ api }) {
  const [places, setPlaces] = useState(null);
  const [filter, setFilter] = useState('todo');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // { place, isNew }
  const [error, setError] = useState('');
  useEffect(() => { api.places().then(setPlaces).catch((e) => setError(e.message)); }, [api]);

  const shown = useMemo(() => (places ?? []).filter((p) => {
    if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === 'todo') return !p.verified_at;
    if (filter === 'live') return p.active;
    if (filter === 'hidden') return !p.active;
    return true;
  }), [places, filter, q]);

  const onSaved = (saved) => setPlaces((cur) => (cur.some((x) => x.id === saved.id) ? cur.map((x) => (x.id === saved.id ? saved : x)) : [...cur, saved]));

  async function download() {
    try {
      const blob = await api.exportPlaces();
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'places.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { setError(e.message); }
  }

  if (error) return <p role="alert" className="rounded-lg bg-sun-soft p-3 font-semibold">{error}</p>;
  if (!places) return <p>Loading places…</p>;
  const live = places.filter((p) => p.active).length;
  return (
    <div className="space-y-4">
      <p className="font-semibold">{live} live · {places.length - live} hidden · {places.filter((p) => !p.verified_at).length} not verified</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search"><input className={input} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Show">
          <select className={input} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="todo">Needs verification</option><option value="live">Live</option><option value="hidden">Hidden</option><option value="all">All</option>
          </select>
        </Field>
        <button className={outline} onClick={() => setEditing({ place: blankPlace(), isNew: true })} type="button">New place</button>
        <button className={outline} onClick={download} type="button">Download places.json</button>
      </div>
      {editing && <PlaceEditor key={editing.place.id || 'new'} api={api} place={editing.place} isNew={editing.isNew} onSaved={onSaved} onCancel={() => setEditing(null)} />}
      <ul className="divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
        {shown.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div>
              <p className="font-bold">{p.name}</p>
              <p className="text-sm text-mute">{p.category} · {p.neighborhood || 'no area'} · {p.verified_at ? `verified ${p.verified_at}` : 'not verified'} · {p.active ? 'live' : 'hidden'}{p.image_url ? ' · photo' : ''}</p>
            </div>
            <button className={outline} type="button" onClick={() => { setEditing({ place: p, isNew: false }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
          </li>
        ))}
        {!shown.length && <li className="p-4 text-mute">Nothing here.</li>}
      </ul>
    </div>
  );
}

function EventsTab({ api }) {
  const [events, setEvents] = useState(null);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api.events().then(setEvents).catch((e) => setMsg(e.message)); }, [api]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setMsg('');
    const body = { ...form, price_rwf: form.price_rwf === null || form.price_rwf === '' ? null : num(form.price_rwf), url: orNull(form.url), end_time: orNull(form.end_time) };
    try {
      const saved = await (form.id ? api.saveEvent(body) : api.createEvent(body));
      setEvents((cur) => [...cur.filter((e) => e.id !== saved.id), saved].sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time)));
      setForm(null);
    } catch (e) { setMsg(e.message); }
  }
  async function remove(id) {
    if (!window.confirm('Delete this event?')) return;
    try { await api.deleteEvent(id); setEvents((cur) => cur.filter((e) => e.id !== id)); } catch (e) { setMsg(e.message); }
  }
  if (!events) return <p>{msg || 'Loading events…'}</p>;
  return (
    <div className="space-y-4">
      <button className={primary} type="button" onClick={() => setForm(blankEvent())}>New event</button>
      {msg && <p role="alert" className="rounded-lg bg-sun-soft p-3 text-sm font-semibold">{msg}</p>}
      {form && (
        <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-md ring-1 ring-ink/10 sm:grid-cols-2">
          <Field label="Title"><input className={input} value={form.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="Category"><select className={input} value={form.category} onChange={(e) => set('category', e.target.value)}>{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Venue"><input className={input} value={form.venue} onChange={(e) => set('venue', e.target.value)} /></Field>
          <Field label="Date"><input type="date" className={input} value={form.date} onChange={(e) => set('date', e.target.value)} /></Field>
          <Field label="Starts"><input type="time" className={input} value={form.start_time} onChange={(e) => set('start_time', e.target.value)} /></Field>
          <Field label="Ends (optional)"><input type="time" className={input} value={form.end_time ?? ''} onChange={(e) => set('end_time', e.target.value)} /></Field>
          <Field label="Ticket price in RWF (empty if unknown, 0 if free)"><input className={input} inputMode="numeric" value={form.price_rwf ?? ''} onChange={(e) => set('price_rwf', e.target.value)} /></Field>
          <Field label="Official link (https)"><input className={input} value={form.url ?? ''} onChange={(e) => set('url', e.target.value)} /></Field>
          <Field label="Short description" className="sm:col-span-2"><textarea className={input} rows="2" maxLength="300" value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Show to visitors</label>
          <div className="flex gap-2 sm:col-span-2">
            <button className={primary} type="button" onClick={save}>Save event</button>
            <button className={outline} type="button" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </div>
      )}
      <ul className="divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
        {events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div><p className="font-bold">{e.title}</p><p className="text-sm text-mute">{e.date} {e.start_time} · {e.venue} · {e.active ? 'visible' : 'hidden'}</p></div>
            <div className="flex gap-2">
              <button className={outline} type="button" onClick={() => setForm(e)}>Edit</button>
              <button className={btn + 'border-2 border-[#9B2C2C] text-[#9B2C2C]'} type="button" onClick={() => remove(e.id)}>Delete</button>
            </div>
          </li>
        ))}
        {!events.length && <li className="p-4 text-mute">No events yet. Only add events you have checked with the organiser.</li>}
      </ul>
    </div>
  );
}

const ACTION_LABELS = { maps_click: 'Directions opened', photos_click: 'Photos opened', reserve_click: 'Call / WhatsApp / order clicks', print: 'Printed or saved as PDF', calendar: 'Added to calendar', share: 'Plans shared', event_click: 'Event links opened', poll_open: 'Group votes opened' };

function Bar({ n, max }) {
  return <span className="inline-block h-2 rounded bg-sky-dark align-middle" style={{ width: `${max ? Math.max(4, Math.round((n / max) * 100)) : 0}px` }} aria-hidden="true" />;
}

function InsightsTab({ api }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { setError(''); api.stats(days).then(setData).catch((e) => setError(e.message)); }, [api, days]);
  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!data) return <p>Loading…</p>;
  const top = Math.max(1, ...data.places.map((p) => p.place_planned));
  const th = 'px-3 py-2 text-left';
  return (
    <div className="space-y-5">
      <p className="text-sm text-mute">Anonymous counts only. No names, no IP addresses, no cookies. Use this to decide which places to verify first.</p>
      <label className="block text-sm font-bold">Period
        <select className={input + ' max-w-xs'} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Plans made', data.totals.plans], ['Group votes', data.totals.polls], ['Layover plans', data.totals.layovers], ['Group trips', data.totals.groups]].map(([l, n]) => (
          <div key={l} className="rounded-xl bg-white p-4 shadow"><p className="text-2xl font-extrabold">{n}</p><p className="text-sm text-mute">{l}</p></div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <h2 className="p-3 font-extrabold">Most planned places</h2>
        <table className="w-full text-sm">
          <thead><tr className="border-b"><th className={th}>Place</th><th className={th}>Planned</th><th className={th}>Added</th><th className={th}>Removed</th><th className={th}>Swapped out</th></tr></thead>
          <tbody>
            {data.places.slice(0, 20).map((p) => (
              <tr key={p.place_id} className="border-b last:border-0">
                <td className="px-3 py-2">{p.name}</td>
                <td className="px-3 py-2"><Bar n={p.place_planned} max={top} /> {p.place_planned}</td>
                <td className="px-3 py-2">{p.place_added}</td><td className="px-3 py-2">{p.place_removed}</td><td className="px-3 py-2">{p.place_swapped_out}</td>
              </tr>
            ))}
            {!data.places.length && <tr><td className="p-4 text-mute" colSpan={5}>No plans yet in this period.</td></tr>}
          </tbody>
        </table>
        <p className="p-3 text-xs text-mute">A place that is often removed or swapped out may have wrong hours, price or location. Check it first.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-4 shadow"><h2 className="font-extrabold">What visitors click</h2>
          <ul className="mt-2 space-y-1 text-sm">{data.actions.map((a) => <li key={a.key} className="flex justify-between"><span>{ACTION_LABELS[a.key]}</span><b>{a.n}</b></li>)}</ul></div>
        <div className="rounded-xl bg-white p-4 shadow"><h2 className="font-extrabold">Interests and languages</h2>
          <ul className="mt-2 space-y-1 text-sm">{data.interests.map((a) => <li key={a.key} className="flex justify-between"><span>{a.key}</span><b>{a.n}</b></li>)}</ul>
          <ul className="mt-3 space-y-1 border-t pt-2 text-sm">{data.languages.map((a) => <li key={a.key} className="flex justify-between"><span>Language: {a.key}</span><b>{a.n}</b></li>)}</ul>
          <ul className="mt-3 space-y-1 border-t pt-2 text-sm">{data.sources.map((a) => <li key={a.key} className="flex justify-between"><span>Plan type: {a.key}</span><b>{a.n}</b></li>)}</ul></div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [pw, setPw] = useState(() => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } });
  const [ok, setOk] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('places');
  const api = useMemo(() => admin(pw), [pw]);

  async function login(password) {
    setError('');
    try {
      await admin(password).login();
      try { sessionStorage.setItem(KEY, password); } catch { /* storage blocked */ }
      setPw(password); setOk(true);
    } catch (e) { setError(e.code === 'ADMIN_DISABLED' ? 'Admin is switched off. Set ADMIN_PASSWORD in server/.env and restart.' : e.message || 'Could not log in.'); }
  }
  useEffect(() => { if (pw) login(pw); /* try the saved password once */ // eslint-disable-line
  }, []);
  function logout() { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setPw(''); setOk(false); }

  return (
    <div className="min-h-screen bg-sun-soft/40">
      <header className="bg-sky-dark text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <h1 className="text-xl font-extrabold">Kigali Free Hours · Owner</h1>
          <a href="/" className="ml-auto text-sm font-bold underline">Open the app</a>
          {ok && <button className="text-sm font-bold underline" onClick={logout} type="button">Log out</button>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        {!ok ? <Login onLogin={login} error={error} /> : (
          <>
            <div role="tablist" className="flex gap-2">
              {[['places', 'Places'], ['events', 'Events'], ['insights', 'Insights']].map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}
                        className={btn + (tab === id ? 'bg-sky-dark text-white' : 'border-2 border-sky-dark text-sky-dark')}>{label}</button>
              ))}
            </div>
            {tab === 'places' && <PlacesTab api={api} />}
            {tab === 'events' && <EventsTab api={api} />}
            {tab === 'insights' && <InsightsTab api={api} />}
          </>
        )}
      </main>
    </div>
  );
}
