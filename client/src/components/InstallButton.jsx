import { useEffect, useState } from 'react';
import { t } from '../strings.js';

// Shows an "Install the app" button when the browser allows it. On iPhone (no install prompt) it shows the manual steps.
export default function InstallButton() {
  const [evt, setEvt] = useState(null);
  const [installed, setInstalled] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches);
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent) && !installed;
  useEffect(() => {
    const on = (e) => { e.preventDefault(); setEvt(e); };
    const done = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', on);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', on); window.removeEventListener('appinstalled', done); };
  }, []);
  if (installed) return null;
  if (evt) {
    return (
      <button type="button" onClick={async () => { evt.prompt(); await evt.userChoice.catch(() => {}); setEvt(null); }}
              className="rounded-xl border-2 border-sky-dark px-4 py-2 font-bold text-sky-dark hover:bg-sun-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-sky/40">
        {t.installApp}
      </button>
    );
  }
  return ios ? <p className="text-xs text-mute">{t.installIos}</p> : null;
}
