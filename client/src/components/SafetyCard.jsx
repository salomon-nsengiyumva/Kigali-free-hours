import Icon from './Icon.jsx';
import { t } from '../strings.js';

function Body() {
  return (
    <div className="mt-3 space-y-4">
      <div>
        <h4 className="text-sm font-extrabold text-ink">{t.safetyNumbersTitle}</h4>
        <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {t.safetyNumbers.map((x) => (
            <li key={x.n} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 ring-1 ring-ink/10">
              <span className="text-sm">{x.label}</span>
              <a href={`tel:${x.n}`} className="text-lg font-extrabold text-sky-dark underline">{x.n}</a>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-mute">{t.safetySource}</p>
      </div>
      <ul className="list-disc space-y-1.5 pl-5 text-sm">
        {t.safetyTips.map((x) => <li key={x}>{x}</li>)}
      </ul>
    </div>
  );
}

// On screen it is collapsible. On paper it is always printed in full.
export default function SafetyCard() {
  return (
    <section aria-labelledby="safety-h" className="rounded-2xl bg-leaf-soft p-4 ring-1 ring-leaf/30">
      <div className="print:hidden">
        <details>
          <summary id="safety-h" className="flex min-h-[44px] cursor-pointer items-center gap-2 text-lg font-extrabold text-leaf">
            <Icon name="shield" className="h-5 w-5" /> {t.safetyTitle}
          </summary>
          <Body />
        </details>
      </div>
      <div className="hidden print:block">
        <h3 className="flex items-center gap-2 text-lg font-extrabold text-leaf"><Icon name="shield" className="h-5 w-5" /> {t.safetyTitle}</h3>
        <Body />
      </div>
    </section>
  );
}
