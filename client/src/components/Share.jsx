import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { LANGS, getLang, initLang, setLang, t } from '../strings.js';

// /share: a page to show on a screen or print, with a QR code that opens the app.
export default function Share() {
  const [, setL] = useState(initLang);
  const [svg, setSvg] = useState('');
  const [copied, setCopied] = useState(false);
  const url = location.origin;
  useEffect(() => { QRCode.toString(url, { type: 'svg', margin: 1, width: 320, errorCorrectionLevel: 'M' }).then(setSvg).catch(() => {}); }, [url]);
  return (
    <div className="min-h-screen bg-sun-soft/40 px-4 py-10 text-center">
      <div className="mx-auto max-w-md space-y-5 rounded-3xl bg-white p-6 shadow-xl">
        <h1 className="text-3xl font-extrabold text-sky-dark">{t.appName}</h1>
        <p>{t.pitch}</p>
        <div role="img" aria-label="QR code" className="mx-auto w-64 max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="font-bold">{t.shareScan}</p>
        <p className="break-all text-sm text-mute">{url}</p>
        <div className="flex items-center justify-center gap-2 print:hidden">
          <button type="button" className="rounded-xl bg-sky-dark px-4 py-2 font-bold text-white" onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? t.copied : t.shareCopy}</button>
          <select aria-label={t.langLabel} className="rounded-lg border-2 border-ink/20 px-2 py-2" value={getLang()}
                  onChange={(e) => { setLang(e.target.value); try { localStorage.setItem('kfh-lang', e.target.value); } catch { /* storage blocked */ } setL(e.target.value); }}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}
