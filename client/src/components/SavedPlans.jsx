import { loadPlans } from '../storage.js';
import { t } from '../strings.js';
import Icon from './Icon.jsx';

export default function SavedPlans({ onOpen }) {
  const plans = loadPlans();
  if (!plans.length) return null;
  return (
    <section aria-labelledby="saved-h" className="mt-8">
      <h3 id="saved-h" className="mb-2 flex items-center gap-2 text-lg font-extrabold"><Icon name="pin" className="h-5 w-5 text-sky-dark" /> {t.savedPlans}</h3>
      <ul className="space-y-2">
        {plans.map((p) => (
          <li key={p.id}>
            <button onClick={() => onOpen(p.plan)} className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl bg-white px-4 py-2 text-left shadow-sm ring-1 ring-ink/10 hover:bg-sky-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">
              <span className="font-bold">{p.title}</span>
              <span className="text-sm text-mute">{p.date}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
