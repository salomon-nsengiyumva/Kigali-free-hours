import { useEffect, useState } from 'react';
import PlanForm from './components/PlanForm.jsx';
import Loading from './components/Loading.jsx';
import Result from './components/Result.jsx';
import Hero from './components/Hero.jsx';
import SavedPlans from './components/SavedPlans.jsx';
import Events from './components/Events.jsx';
import Admin from './components/Admin.jsx';
import Poll from './components/Poll.jsx';
import Share from './components/Share.jsx';
import InstallButton from './components/InstallButton.jsx';
import { createPlan, editPlan, getPlan, getStartPoints, swapStop } from './api.js';
import { getSaved, savePlan } from './storage.js';
import { LANGS, detectLang, getLang, setLang, t } from './strings.js';

function initialLang() {
  let saved = null;
  try { saved = localStorage.getItem('kfh-lang'); } catch { /* storage blocked */ }
  const code = LANGS.some((l) => l.code === saved) ? saved : detectLang();
  setLang(code);
  return code;
}

// Set VITE_CONTACT_WHATSAPP (digits with country code) in client/.env or the host settings to show a 'Report a problem' link.
const CONTACT = /^\d{8,15}$/.test(import.meta.env.VITE_CONTACT_WHATSAPP ?? '') ? import.meta.env.VITE_CONTACT_WHATSAPP : '';
const sharedId = () => location.pathname.match(/^\/p\/([A-Za-z0-9_-]+)/)?.[1];

function Main() {
  const [lang, setLangState] = useState(initialLang);
  const [startPoints, setStartPoints] = useState([]);
  const [view, setView] = useState(sharedId() ? 'loading' : 'form');
  const [plan, setPlan] = useState(null);
  const [message, setMessage] = useState(''); // form-level error or empty-state text
  const [notice, setNotice] = useState(''); // message shown on the result screen
  const [shared, setShared] = useState(Boolean(sharedId()));
  const [swapping, setSwapping] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  function changeLang(code) {
    setLang(code);
    setLangState(code);
    try { localStorage.setItem('kfh-lang', code); } catch { /* storage blocked */ }
  }

  useEffect(() => { getStartPoints().then(setStartPoints).catch(() => setMessage(t.errNetwork)); }, []);

  useEffect(() => {
    const id = sharedId();
    if (!id) return;
    getPlan(id)
      .then((p) => { setPlan(p); setView('result'); })
      .catch((e) => {
        const saved = e.code === 'NETWORK' ? getSaved(id) : null; // offline: open the copy saved on this device
        if (saved) { setPlan(saved); setView('result'); return; }
        setMessage(e.code === 'NOT_FOUND' ? t.notFound : t.errNetwork); setView('form'); setShared(false);
      });
  }, []);

  useEffect(() => { if (plan) savePlan(plan); }, [plan]);

  const point = (id, coords) => coords ?? startPoints.find((s) => s.id === id);

  async function submit(req, { keepView = false } = {}) {
    if (!keepView) setView('loading');
    setMessage(''); setNotice('');
    try {
      const res = await createPlan(req);
      if (res.status === 'no_places_fit') {
        if (keepView) setNotice(res.message); else { setMessage(res.message); setView('form'); }
        return;
      }
      setPlan(res); setShared(false); setView('result');
      history.replaceState(null, '', '/');
    } catch (e) {
      const text = e.code === 'NETWORK' ? t.errNetwork : e.message || t.errGeneric;
      if (keepView) setNotice(text); else { setMessage(text); setView('form'); }
    }
  }

  async function regenerate() {
    setRegenerating(true);
    await submit({ ...plan.request, exclude: plan.stops.map((s) => s.place_id) }, { keepView: true });
    setRegenerating(false);
  }

  async function swap(placeId) {
    setSwapping(placeId); setNotice('');
    try {
      const res = await swapStop(plan.id, placeId);
      if (res.status === 'no_alternative') setNotice(t.noAlternative || res.message);
      else setPlan(res);
    } catch (e) {
      setNotice(e.code === 'NETWORK' ? t.errNetwork : e.message || t.errGeneric);
    } finally {
      setSwapping(null);
    }
  }

  // Remove, move or add a stop. The server rechecks the whole day and refuses changes that would not fit.
  async function edit(body) {
    setEditing(true); setNotice('');
    try {
      const res = await editPlan(plan.id, body);
      if (res.status === 'cannot_edit') setNotice(res.message);
      else setPlan(res);
    } catch (e) {
      setNotice(e.code === 'NETWORK' ? t.errNetwork : e.message || t.errGeneric);
    } finally {
      setEditing(false);
    }
  }
  const remove = (place_id) => edit({ action: 'remove', place_id });
  const move = (place_id, direction) => edit({ action: 'move', place_id, direction });
  const add = (place_id) => edit({ action: 'add', place_id });

  function open(saved) { setPlan(saved); setShared(false); setNotice(''); setView('result'); }
  function reset() { history.replaceState(null, '', '/'); setShared(false); setPlan(null); setMessage(''); setNotice(''); setView('form'); }

  const req = plan?.request;
  return (
    <div className="min-h-screen bg-sun-soft/40">
      <div aria-hidden="true" className="flex h-1.5"><span className="flex-1 bg-sky" /><span className="flex-1 bg-sun" /><span className="flex-1 bg-leaf" /></div>
      <header className="bg-sky-dark text-white print:bg-white print:text-ink">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <div aria-hidden="true" className="flex h-9 w-9 overflow-hidden rounded-full ring-2 ring-white/70"><span className="w-1/3 bg-sky" /><span className="w-1/3 bg-sun" /><span className="w-1/3 bg-leaf" /></div>
          <h1 className="text-xl font-extrabold tracking-tight">{t.appName}</h1>
          <label className="ml-auto text-sm font-semibold print:hidden">
            <span className="sr-only">{t.langLabel}</span>
            <select value={getLang()} onChange={(e) => changeLang(e.target.value)} aria-label={t.langLabel}
                    className="min-h-[40px] rounded-lg border-2 border-white/60 bg-sky-dark px-2 text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-sun/70">
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
        </div>
      </header>
      {view === 'form' && <Hero />}
      <main className={'mx-auto max-w-5xl px-4 pb-12 ' + (view === 'form' ? '-mt-16 sm:-mt-20' : 'pt-6')}>
        {view === 'form' && (
          <div className="relative mx-auto max-w-2xl">
            <PlanForm startPoints={startPoints} onSubmit={submit} busy={false} error={message} />
            <SavedPlans onOpen={open} />
            <Events />
          </div>
        )}
        {view === 'loading' && <div className="mx-auto max-w-2xl"><Loading /></div>}
        {view === 'result' && plan && (
          <Result
            plan={plan}
            shared={shared}
            start={point(req?.start_point, req?.start_coords)}
            end={point(req?.end_point)}
            onNew={reset}
            onRegenerate={regenerate}
            onSwap={swap}
            onRemove={remove}
            onMove={move}
            onAdd={add}
            swapping={swapping}
            editing={editing}
            regenerating={regenerating}
            notice={notice}
          />
        )}
      </main>
      <footer className="border-t border-ink/10 py-6 text-center text-sm text-mute">
        {t.footer}
        <div className="mt-2 print:hidden"><InstallButton /></div>
        {CONTACT && (
          <p className="mt-2">
            <a className="font-bold text-sky-dark underline" href={`https://wa.me/${CONTACT}`} target="_blank" rel="noopener noreferrer">{t.reportProblem}</a>
          </p>
        )}
      </footer>
    </div>
  );
}

// /admin is the owner's page (places, photos, events). Everything else is the visitor app.
export default function App() {
  const path = location.pathname.replace(/\/+$/, '');
  if (path === '/admin') return <Admin />;
  if (path === '/share') return <Share />;
  if (/^\/v\/[A-Za-z0-9_-]+$/.test(path)) return <Poll id={path.slice(3)} />;
  return <Main />;
}
