import { Link } from 'react-router-dom';
import { itemsIn, topicsOf } from '../content';
import { SUBJECT_LIST } from '../content/subjects';
import { subjectStyle } from '../components/SubjectChip';
import { dayKey, streakOf, useProgress } from '../lib/progress';

export function Home() {
  const progress = useProgress();
  const streak = streakOf(progress.days);
  const today = progress.days[dayKey()] ?? 0;

  return (
    <main className="page">
      <header className="home-head">
        <span className="logo">Fiszkimatura</span>
        <div className="stats" aria-label="Twoje statystyki">
          <span className="stat">
            <strong>{streak}</strong> {streak === 1 ? 'dzień' : 'dni'} z rzędu
          </span>
          <span className="stat">
            <strong>{today}</strong> dziś
          </span>
        </div>
      </header>

      <section className="hero">
        <h1>Zamiast scrollować bez sensu — scrolluj teorię.</h1>
        <p className="muted">Krótkie karty i szybkie pytania z matury. Kilka minut dziennie wystarczy.</p>
        <Link to="/feed/all" className="btn btn--primary btn--lg">
          Zacznij przewijać
        </Link>
      </section>

      <section aria-labelledby="subjects-h">
        <h2 id="subjects-h" className="section-title">
          Przedmioty
        </h2>
        <ul className="subject-grid">
          {SUBJECT_LIST.map((s) => {
            const items = itemsIn({ kind: 'subject', subject: s.id });
            const seen = items.filter(({ item }) => progress.items[item.id]?.seen).length;
            const pct = items.length ? Math.round((seen / items.length) * 100) : 0;
            return (
              <li key={s.id}>
                <Link to={`/s/${s.id}`} className="subject-card" style={subjectStyle(s.id)}>
                  <span className="subject-card__symbol" aria-hidden>
                    {s.symbol}
                  </span>
                  <span className="subject-card__name">{s.name}</span>
                  <span className="subject-card__meta">
                    poziom {s.level} · {topicsOf(s.id).length} dz. · {items.length} poz.
                  </span>
                  <span className="meter" aria-label={`Przerobione ${pct}%`}>
                    <span style={{ width: `${pct}%` }} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
