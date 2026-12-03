import { useCallback, useEffect, useRef, useState } from 'react';
import { finalizePoll, getPoll, sendVote, track } from '../api.js';
import { categoryLabel, fill, formatRange } from '../lib.js';
import { getLang, initLang, setLang, LANGS, t } from '../strings.js';

// A stable anonymous id for this browser. It is random, not linked to a person, and the vote is deleted after 30 days.
function voterId() {
  try {
    let v = localStorage.getItem('kfh-voter');
    if (!v) {
      v = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, '').slice(0, 32).padEnd(8, 'x');
      localStorage.setItem('kfh-voter', v);
    }
    return v;
  } catch { return `v${Math.random().toString(36).slice(2, 12)}`; }
}

const btn = 'inline-flex min-h-[48px] items-center justify-center rounded-xl px-5 font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40 disabled:opacity-60 ';

export default function Poll({ id }) {
  const [, setLangState] = useState(initLang);
  const [poll, setPoll] = useState(null);
  const [mine, setMine] = useState({});
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const voter = useRef(voterId());
  const touched = useRef(false);
  const ownerToken = (() => { try { return localStorage.getItem(`kfh-poll-${id}`); } catch { return null; } })();

  const load = useCallback(async () => {
    try { setPoll(await getPoll(id)); setError(''); } catch (e) { setError(e.code === 'NOT_FOUND' ? e.message : t.errNetwork); }
  }, [id]);
  useEffect(() => { track('poll_open'); load(); }, [load]);
  useEffect(() => { const i = setInterval(() => { if (!touched.current) load(); }, 10000); return () => clearInterval(i); }, [load]);

  async function choose(place_id, value) {
    touched.current = true;
    const next = { ...mine, [place_id]: value };
    setMine(next);
    try { setPoll(await sendVote(id, voter.current, next)); setNote(t.voteSaved); setError(''); }
    catch (e) { setError(e.code === 'CLOSED' ? t.voteClosed : e.message || t.errGeneric); }
    finally { touched.current = false; }
  }

  async function finish() {
    setBusy(true);
    try {
      const out = await finalizePoll(id, ownerToken);
      setNote(out.skipped.length ? t.voteSkipped : '');
      await load();
    } catch (e) { setError(e.code === 'NO_VOTES' ? t.voteNoVotes : e.message || t.errGeneric); }
    setBusy(false);
  }

  const link = `${location.origin}/v/${id}`;
  const closed = Boolean(poll?.final_plan_id);
  return (
    <div className="min-h-screen bg-sun-soft/40">
      <header className="bg-sky-dark text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <a href="/" className="text-lg font-extrabold">{t.appName}</a>
          <select className="ml-auto rounded-lg bg-white px-2 py-1 text-ink" aria-label={t.langLabel} value={getLang()}
                  onChange={(e) => { setLang(e.target.value); try { localStorage.setItem('kfh-lang', e.target.value); } catch { /* storage blocked */ } setLangState(e.target.value); }}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <h1 className="text-2xl font-extrabold">{t.voteTitle}</h1>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        {!poll && !error && <p>{t.loadingPlaces}</p>}
        {poll && (
          <>
            <p className="text-ink/80">{closed ? t.voteClosed : t.voteHelp}</p>
            <p className="text-sm font-bold text-sky-dark">{fill(t.voteCount, { n: poll.voters })}</p>
            {note && <p role="status" className="rounded-lg bg-leaf-soft p-3 text-sm">{note}</p>}
            <ul className="space-y-3">
              {poll.options.map((o) => {
                const tl = poll.tallies[o.place_id] ?? { yes: 0, no: 0 };
                const pick = mine[o.place_id];
                return (
                  <li key={o.place_id} className="rounded-2xl bg-white p-4 shadow">
                    <p className="text-xs font-bold uppercase tracking-wider text-mute">{categoryLabel(o.category)}{o.extra ? ` · ${t.voteExtra}` : ''}</p>
                    <h2 className="text-lg font-extrabold">{o.name}</h2>
                    <p className="text-sm text-ink/70">{o.arrive ? `${o.arrive}–${o.leave} · ` : ''}{formatRange(o.spend_min_rwf, o.spend_max_rwf)}</p>
                    <div className="mt-3 flex items-center gap-2">
                      {['yes', 'no'].map((v) => (
                        <button key={v} type="button" disabled={closed} aria-pressed={pick === v} onClick={() => choose(o.place_id, v)}
                                className={btn + (pick === v ? (v === 'yes' ? 'bg-leaf text-white' : 'bg-red-700 text-white') : 'border-2 border-ink/25 text-ink')}>
                          {v === 'yes' ? t.voteYes : t.voteNo} ({tl[v]})
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            {!closed && (
              <div className="rounded-2xl bg-white p-4 shadow">
                <p className="text-sm font-bold">{t.voteLink}</p>
                <input readOnly value={link} onFocus={(e) => e.target.select()} className="mt-1 w-full rounded-lg border-2 border-ink/20 px-3 py-2 text-sm" aria-label={t.voteLink} />
                {ownerToken && (
                  <>
                    <p className="mt-3 text-sm text-ink/70">{t.voteOwnerNote}</p>
                    <button type="button" onClick={finish} disabled={busy} className={btn + 'mt-2 bg-sky-dark text-white'}>{t.voteFinalize}</button>
                  </>
                )}
              </div>
            )}
            {closed && <a href={`/p/${poll.final_plan_id}`} className={btn + 'bg-leaf text-white'}>{t.voteOpenFinal}</a>}
            <a href={`/p/${poll.plan_id}`} className="block text-sm font-bold text-sky-dark underline">{t.voteBack}</a>
          </>
        )}
      </main>
    </div>
  );
}
