import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { t } from '../strings.js';

export default function Loading() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % t.loadingLines.length), 1800);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" aria-live="polite" className="space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-ink/10">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full bg-sun text-ink"><Icon name="route" className="h-6 w-6" /></span>
        <div>
          <h2 className="text-xl font-extrabold text-sky-dark">{t.loadingTitle}</h2>
          <p className="text-mute">{t.loadingLines[i]}</p>
        </div>
      </div>
      {[0, 1, 2].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl bg-sky-soft" />)}
    </div>
  );
}
