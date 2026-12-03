// Small stroke icons (24x24). Decorative by default.
const P = {
  culture: 'M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10M2 10l10-6 10 6',
  art: 'M12 3a9 9 0 100 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A3.7 3.7 0 0021 10.7C21 6.4 17 3 12 3zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01',
  food: 'M4 8h12v6a5 5 0 01-5 5H9a5 5 0 01-5-5V8zm12 1h2a2 2 0 010 4h-2M7 3v2m4-2v2',
  market: 'M5 8h14l-1 12H6L5 8zm4 0V6a3 3 0 016 0v2',
  nature: 'M3 19l6-10 4 6 3-4 5 8H3z',
  nightlife: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  entertainment: 'M3 8a2 2 0 012-2h14a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4V8zm11-2v12',
  image: 'M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zm0 11l5-5 4 4 3-3 5 5M9 9.5h.01',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  pin: 'M12 21s7-5.6 7-11a7 7 0 10-14 0c0 5.4 7 11 7 11zm0-8.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  wallet: 'M3 7a2 2 0 012-2h13v4M3 7v10a2 2 0 002 2h14a1 1 0 001-1v-8a1 1 0 00-1-1H5a2 2 0 01-2-2zm14 6h.01',
  share: 'M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4m4-4v13',
  route: 'M6 19a2 2 0 100-4 2 2 0 000 4zm12-10a2 2 0 100-4 2 2 0 000 4zM8 17h6a3 3 0 003-3v-1a3 3 0 00-3-3h-4a3 3 0 01-3-3V7',
  navigate: 'M3 11l18-8-8 18-2-8-8-2z',
  location: 'M12 2v3m0 14v3M2 12h3m14 0h3M12 17a5 5 0 100-10 5 5 0 000 10z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z',
  signal: 'M5 19v-3m5 3v-7m5 7V8m5 11V4',
  back: 'M10 19l-7-7 7-7m-7 7h18',
};
export default function Icon({ name, className = 'h-5 w-5', label }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
         className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <path d={P[name] ?? P.pin} />
    </svg>
  );
}
