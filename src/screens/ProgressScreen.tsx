import { useRef, useState, type ChangeEvent } from 'react';
import { BackLink } from '../components/BackLink';
import { TOPICS } from '../content';
import { exportProgress, importProgress, resetProgress, streakOf, useProgress } from '../lib/progress';

const TOTAL = TOPICS.reduce((n, t) => n + t.items.length, 0);

export function ProgressScreen() {
  const p = useProgress();
  const fileInput = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const seen = Object.values(p.items).filter((s) => s.seen > 0).length;
  const answers = Object.values(p.days).reduce((a, b) => a + b, 0);
  const cards = Object.keys(p.srs).length;

  function download() {
    const blob = new Blob([exportProgress()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fiszkimatura-postep-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('Plik z postępem został pobrany.');
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!window.confirm('Wczytanie pliku zastąpi postęp zapisany na tym urządzeniu. Kontynuować?')) return;
    setMsg(importProgress(await file.text()) ? 'Postęp wczytany.' : 'To nie jest plik z postępem Fiszkimatury.');
  }

  function reset() {
    if (!window.confirm('Usunąć cały postęp z tego urządzenia? Tego nie da się cofnąć (chyba że masz pobrany plik).')) return;
    resetProgress();
    setMsg('Postęp wyczyszczony.');
  }

  return (
    <main className="page">
      <BackLink to="/" label="Start" />
      <h1 className="page-title">Twój postęp</h1>

      <dl className="stat-grid">
        <div><dt>Seria</dt><dd>{streakOf(p.days) === 1 ? "1 dzień" : `${streakOf(p.days)} dni`}</dd></div>
        <div><dt>Odpowiedzi</dt><dd>{answers}</dd></div>
        <div><dt>Przerobione</dt><dd>{seen}/{TOTAL}</dd></div>
        <div><dt>Fiszki w powtórkach</dt><dd>{cards}</dd></div>
      </dl>

      <h2 className="section-title">Przenieś na inne urządzenie</h2>
      <p className="muted">Postęp jest zapisany tylko w tej przeglądarce. Pobierz plik i wczytaj go na telefonie albo komputerze.</p>
      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={download}>Pobierz postęp</button>
        <button type="button" className="btn btn--ghost" onClick={() => fileInput.current?.click()}>Wczytaj z pliku</button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={upload} />
      </div>
      {msg && <p role="status">{msg}</p>}

      <h2 className="section-title">Strefa ostrożności</h2>
      <div className="actions">
        <button type="button" className="btn btn--danger" onClick={reset}>Wyczyść postęp</button>
      </div>
    </main>
  );
}
