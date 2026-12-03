import Icon from './Icon.jsx';
import { t } from '../strings.js';

// Illustrated hero: sun over layered Rwandan hills. Pure SVG, so it loads instantly on 3G.
export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-sky-dark text-white">
      <svg aria-hidden="true" viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <circle cx="940" cy="150" r="125" fill="#FAD201" opacity=".18" />
        <circle cx="940" cy="150" r="76" fill="#FAD201" opacity=".95" />
        <path d="M0 270 C150 200 260 230 380 210 C520 186 600 250 760 224 C920 198 1040 240 1200 206 L1200 360 L0 360 Z" fill="#2E8B57" opacity=".55" />
        <path d="M0 300 C140 250 240 280 380 262 C540 242 640 300 800 278 C960 256 1060 290 1200 262 L1200 360 L0 360 Z" fill="#20603D" />
        <path d="M0 336 C200 306 320 330 520 316 C720 302 900 338 1200 312 L1200 360 L0 360 Z" fill="#164A2E" />
      </svg>
      <div className="relative mx-auto max-w-5xl px-4 pb-24 pt-10 sm:pb-28 sm:pt-14">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur">
          <Icon name="location" className="h-4 w-4" /> Kigali, Rwanda
        </p>
        <h2 className="max-w-xl text-4xl font-extrabold leading-tight sm:text-5xl">{t.heroTitle}</h2>
        <p className="mt-3 max-w-xl text-lg text-white/95">{t.pitch}</p>
        <ul className="mt-5 flex flex-wrap gap-2 text-sm font-semibold">
          {t.heroBadges.map((b) => (
            <li key={b.text} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-ink">
              <Icon name={b.icon} className="h-4 w-4 text-leaf" /> {b.text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
