import { Link } from 'react-router-dom';
import { itemsIn, topicsOf } from '../content';
import { SUBJECT_LIST } from '../content/subjects';
import { subjectStyle } from '../components/SubjectChip';
import { dayKey, streakOf, useProgress } from '../lib/progress';
import { planReview } from '../lib/review';

export function Home() {
  const progress = useProgress();
  const streak = streakOf(progress.days);
  const today = progress.days[dayKey()] ?? 0;
  const plan = planReview(itemsIn({ kind: 'all' }), progress);
  const toReview = plan.due.length + plan.fresh.length;

  return (
    <main className="page">
      <header className="home-head">
        <span className="logo">Fiszkimatura</span>
        <Link to="/postep" className="stats" aria-label="Twój postęp — szczegóły">
          <span className="stat">
            <strong>{streak}</strong> {streak === 1 ? 'dzień' : 'dni'} z rzędu
          </span>
          <span className="stat">
            <strong>{today}</strong> dziś
          </span>
        </Link>
      </header>

      <section className="hero">
        <h1>Zamiast scrollować bez sensu — scrolluj teorię.</h1>
        <p className="muted">Krótkie karty i szybkie pytania z matury. Kilka minut dziennie wystarczy.</p>
        <Link to="/feed/all" className="btn btn--primary btn--lg">
          Zacznij przewijać
        </Link>
        <div className="actions">
          <Link to="/review/all" className="btn btn--ghost">
            Powtórki fiszek{toReview > 0 && <span className="count-badge">{toReview}</span>}
          </Link>
          <Link to="/sprint/all" className="btn btn--ghost">
            Sprint 60 s
          </Link>
        </div>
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
