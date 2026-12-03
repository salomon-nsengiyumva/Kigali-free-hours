import { useEffect, useState } from 'react';
import PlanForm from './components/PlanForm.jsx';
import Loading from './components/Loading.jsx';
import Result from './components/Result.jsx';
import Hero from './components/Hero.jsx';
import SavedPlans from './components/SavedPlans.jsx';
import { createPlan, getPlan, getStartPoints, swapStop } from './api.js';
import { getSaved, savePlan } from './storage.js';
import { t } from './strings.js';

const sharedId = () => location.pathname.match(/^\/p\/([A-Za-z0-9_-]+)/)?.[1];

export default function App() {
  const [startPoints, setStartPoints] = useState([]);
  const [view, setView] = useState(sharedId() ? 'loading' : 'form');
  const [plan, setPlan] = useState(null);
  const [message, setMessage] = useState(''); // form-level error or empty-state text
  const [notice, setNotice] = useState(''); // message shown on the result screen
  const [shared, setShared] = useState(Boolean(sharedId()));
  const [swapping, setSwapping] = useState(null);
  const [regenerating, setRegenerating] = useState(false);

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

  function open(saved) { setPlan(saved); setShared(false); setNotice(''); setView('result'); }
  function reset() { history.replaceState(null, '', '/'); setShared(false); setPlan(null); setMessage(''); setNotice(''); setView('form'); }

  const req = plan?.request;
  return (
    <div className="min-h-screen bg-sun-soft/40">
      <div aria-hidden="true" className="flex h-1.5"><span className="flex-1 bg-sky" /><span className="flex-1 bg-sun" /><span className="flex-1 bg-leaf" /></div>
      <header className="bg-sky-dark text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <div aria-hidden="true" className="flex h-9 w-9 overflow-hidden rounded-full ring-2 ring-white/70"><span className="w-1/3 bg-sky" /><span className="w-1/3 bg-sun" /><span className="w-1/3 bg-leaf" /></div>
          <h1 className="text-xl font-extrabold tracking-tight">{t.appName}</h1>
        </div>
      </header>
      {view === 'form' && <Hero />}
      <main className={'mx-auto max-w-5xl px-4 pb-12 ' + (view === 'form' ? '-mt-16 sm:-mt-20' : 'pt-6')}>
        {view === 'form' && (
          <div className="relative mx-auto max-w-2xl">
            <PlanForm startPoints={startPoints} onSubmit={submit} busy={false} error={message} />
            <SavedPlans onOpen={open} />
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
            swapping={swapping}
            regenerating={regenerating}
            notice={notice}
          />
        )}
      </main>
      <footer className="border-t border-ink/10 py-6 text-center text-sm text-mute">
        Kigali Free Hours · Built for the Workpeg × Open Source Kigali tourism hackathon
      </footer>
    </div>
  );
}
