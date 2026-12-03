import { useState } from 'react';
import StopCard from './StopCard.jsx';
import AddPlace from './AddPlace.jsx';
import SafetyCard from './SafetyCard.jsx';
import MapView from './MapView.jsx';
import Icon from './Icon.jsx';
import { t } from '../strings.js';
import { fill, formatRange, formatRwf, fromMin, toMin } from '../lib.js';
import { downloadIcs } from '../ics.js';
import { startPoll, track } from '../api.js';

function Stat({ icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-md ring-1 ring-ink/10 sm:p-4">
      <Icon name={icon} className="mx-auto h-5 w-5 text-sky-dark" />
      <p className="mt-1 text-base font-extrabold leading-tight sm:text-lg">{value}</p>
      <p className="text-xs font-semibold text-mute">{label}</p>
    </div>
  );
}

function SpendPanel({ plan }) {
  const budget = plan.budget_rwf ?? plan.request?.budget_rwf ?? 0;
  const max = plan.total_spend_max_rwf;
  const spare = budget - max;
  const taxi = plan.stops.reduce((n, s) => n + s.ride_taxi_rwf, 0) + (plan.return_leg?.taxi ?? 0);
  return (
    <section aria-labelledby="spend-h" className="space-y-2 rounded-2xl bg-sun-soft p-4 ring-1 ring-sun">
      <h3 id="spend-h" className="flex items-center gap-2 text-lg font-extrabold"><Icon name="wallet" className="h-5 w-5 text-leaf" /> {t.spendTitle}</h3>
      <p className="text-lg font-bold">{formatRange(plan.total_spend_min_rwf, max)} <span className="text-sm font-semibold text-mute">· {formatRwf(budget)} {t.spendOfBudget}</span></p>
      <p className="text-sm font-semibold">
        {spare >= 0
          ? `${t.spendFits}: ${fill(t.spendLeft, { x: formatRwf(spare) })}.`
          : `${fill(t.spendOver, { x: formatRwf(-spare) })}.`}
      </p>
      <p className="text-sm"><span className="font-bold">{t.rides}:</span> {fill(t.ridesLine, { moto: formatRwf(plan.rides_moto_rwf), taxi: formatRwf(taxi) })}</p>
      <p className="text-xs text-mute">{t.estimates}</p>
    </section>
  );
}

function Weather({ weather }) {
  if (!weather || weather.rain_probability == null) return null;
  const likely = weather.rain_likely;
  return (
    <p role="status" className={'flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ring-1 ' + (likely ? 'bg-sky-soft text-sky-dark ring-sky' : 'bg-leaf-soft text-ink ring-leaf/30')}>
      <Icon name={likely ? 'shield' : 'sparkle'} className="h-5 w-5 shrink-0" />
      {fill(likely ? t.rainLikely : t.rainDry, { p: weather.rain_probability })}
    </p>
  );
}

export default function Result({ plan, start, end, shared, onNew, onRegenerate, onSwap, onRemove, onMove, onAdd, swapping, editing, regenerating, notice }) {
  const [copied, setCopied] = useState(false);
  const [pollBusy, setPollBusy] = useState(false);
  async function vote() {
    setPollBusy(true);
    try {
      const p = await startPoll(plan.id);
      try { localStorage.setItem(`kfh-poll-${p.poll_id}`, p.owner_token); } catch { /* storage blocked */ }
      location.assign(`/v/${p.poll_id}`);
    } catch { setPollBusy(false); }
  }
  const url = `${location.origin}/p/${plan.id}`;
  const btn = 'inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 font-bold focus:outline-none focus-visible:ring-4 disabled:opacity-60 ';

  async function share() {
    track('share');
    try {
      if (navigator.share) await navigator.share({ title: plan.title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    } catch { /* user cancelled */ }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-ink/10 sm:p-7">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink">
            <Icon name="sparkle" className="h-3.5 w-3.5" /> {plan.source === 'ai' ? t.aiPlan : t.quickPlan}
          </p>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight text-sky-dark">{plan.source === 'ai' ? plan.title : t.quickPlan}</h2>
          <p className="mt-1 text-mute">{plan.source === 'ai' ? plan.summary : t.quickPlanNote}</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Stat icon="clock" label={t.backBy} value={plan.ends_at} />
          <Stat icon="pin" label={t.stops} value={plan.stops.length} />
          <Stat icon="wallet" label={t.spend} value={formatRange(plan.total_spend_min_rwf, plan.total_spend_max_rwf).replace(' RWF', '')} />
        </div>
        {plan.request?.layover && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-sky-soft p-3 text-sm font-semibold text-sky-dark ring-1 ring-sky">
            <Icon name="route" className="h-5 w-5 shrink-0" />
            <span>{fill(t.layoverBanner, { flight: plan.request.layover.flight_time, by: fromMin(toMin(plan.request.layover.flight_time) - plan.request.layover.buffer_min) })} {t.layoverTip}</span>
          </p>
        )}
        <Weather weather={plan.weather} />
        <SpendPanel plan={plan} />
        {notice && <p role="status" className="rounded-xl bg-sun-soft p-3 text-sm font-semibold ring-1 ring-sun">{notice}</p>}
        <div className="flex flex-wrap gap-3 print:hidden">
          {!shared && (
            <button onClick={share} className={btn + 'bg-sky-dark text-white hover:bg-sky-dark/90 focus-visible:ring-sky/50'}>
              <Icon name="share" className="h-4 w-4" /> {copied ? t.copied : t.share}
            </button>
          )}
          {!shared && (
            <button onClick={onRegenerate} disabled={regenerating} className={btn + 'border-2 border-sky-dark text-sky-dark hover:bg-sun-soft focus-visible:ring-sky/50'}>
              <Icon name="sparkle" className="h-4 w-4" /> {regenerating ? t.regenerating : t.regenerate}
            </button>
          )}
          {!shared && (
            <button onClick={vote} disabled={pollBusy} className={btn + 'border-2 border-sky-dark text-sky-dark hover:bg-sun-soft focus-visible:ring-sky/50'}>
              <Icon name="share" className="h-4 w-4" /> {pollBusy ? t.voteCreating : t.voteStart}
            </button>
          )}
          <button onClick={() => { track('calendar'); downloadIcs(plan); }} className={btn + 'border-2 border-ink/25 text-ink hover:bg-sun-soft focus-visible:ring-sky/50'}>
            <Icon name="clock" className="h-4 w-4" /> {t.addCalendar}
          </button>
          <button onClick={() => { track('print'); window.print(); }} className={btn + 'border-2 border-ink/25 text-ink hover:bg-sun-soft focus-visible:ring-sky/50'}>
            <Icon name="share" className="h-4 w-4" /> {t.print}
          </button>
          <button onClick={onNew} className={btn + 'border-2 border-leaf text-leaf hover:bg-leaf-soft focus-visible:ring-leaf/40'}>
            <Icon name="back" className="h-4 w-4" /> {shared ? t.makeMyOwn : t.newPlan}
          </button>
        </div>
        <p className="text-xs text-mute print:hidden">{t.savedOffline}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="relative">
          <span aria-hidden="true" className="absolute bottom-6 left-[17px] top-6 w-1 rounded bg-sky-dark/20 sm:left-[19px]" />
          <ol className="relative space-y-5">
            {plan.stops.map((s, i) => (
              <StopCard key={s.place_id} stop={s} index={i} request={plan.request} last={i === plan.stops.length - 1} onSwap={onSwap} onRemove={onRemove} onMove={onMove}
                        swapping={swapping} busy={editing || Boolean(swapping)} readOnly={shared} />
            ))}
          </ol>
          {!shared && <div className="relative mt-5 pl-12 sm:pl-14 print:hidden"><AddPlace inPlan={plan.stops.map((s) => s.place_id)} onAdd={onAdd} busy={editing} /></div>}
        </div>
        <div className="lg:sticky lg:top-4 lg:h-[75vh] lg:self-start print:hidden">
          <h3 className="mb-2 flex items-center gap-2 text-lg font-extrabold text-ink"><Icon name="route" className="h-5 w-5 text-sky-dark" /> {t.mapTitle}</h3>
          <MapView stops={plan.stops} start={start} end={end} />
        </div>
      </div>
      <SafetyCard />
      <p className="text-xs text-mute">{t.usdHint}</p>
      <p className="hidden text-center text-xs text-mute print:block">{t.printFooter}</p>
    </div>
  );
}
