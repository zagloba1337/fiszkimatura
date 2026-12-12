import { CircleUser, Flame, Layers, Target, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { activeSubjects, itemsIn, topicsOf } from '../content';
import { SUBJECTS } from '../content/subjects';
import { SubjectIcon } from '../components/icons';
import { useAccount } from '../lib/account';
import { dayKey, streakOf, useProgress } from '../lib/progress';
import { planReview } from '../lib/review';

export function Home() {
  const progress = useProgress();
  const account = useAccount();
  const streak = streakOf(progress.days);
  const today = progress.days[dayKey()] ?? 0;
  const plan = planReview(itemsIn({ kind: 'all' }), progress);
  const toReview = plan.due.length + plan.fresh.length;

  return (
    <main className="page">
      <header className="home-head">
        <span className="logo">Fiszkimatura</span>
        <nav className="stats" aria-label="Twój postęp i konto">
          <Link to="/postep" className={`stat stat--streak ${streak === 0 ? 'is-cold' : ''}`} aria-label={`Seria: ${streak} dni z rzędu`}>
            <Flame aria-hidden size={22} strokeWidth={2.5} fill={streak > 0 ? 'currentColor' : 'none'} />
            {streak}
          </Link>
          <Link to="/postep" className="stat" aria-label={`Dziś odpowiedzi: ${today}`}>
            <Target aria-hidden size={22} strokeWidth={2.5} />
            {today}
          </Link>
          <Link to="/profil" className="icon-btn" aria-label={account.status === 'signed-in' ? `Profil: ${account.nick}` : 'Profil'}>
            <CircleUser aria-hidden size={26} strokeWidth={2.25} />
          </Link>
        </nav>
      </header>

      {account.status === 'signed-out' && (
        <div className="tile account-banner">
          <p>Załóż konto, żeby postęp nie przepadł i był na każdym urządzeniu.</p>
          <Link to="/profil" className="btn btn--primary">
            Konto
          </Link>
        </div>
      )}

      <section className="hero">
        <h1>Zamiast scrollować bez sensu, scrolluj teorię.</h1>
        <p className="muted">Krótkie karty i szybkie pytania z matury. Częściej wraca to, czego jeszcze nie umiesz.</p>
        <Link to="/feed/all" className="btn btn--primary btn--lg btn--block">
          Zacznij przewijać
        </Link>
        <div className="actions">
          <Link to="/review/all" className="btn btn--ghost">
            <Layers aria-hidden size={18} strokeWidth={2.5} />
            Powtórki
            {toReview > 0 && <span className="count-badge">{toReview}</span>}
          </Link>
          <Link to="/sprint/all" className="btn btn--ghost">
            <Zap aria-hidden size={18} strokeWidth={2.5} />
            Sprint 60 s
          </Link>
        </div>
      </section>

      <section aria-labelledby="subjects-h">
        <div className="section-head">
          <h2 id="subjects-h" className="section-title">
            Twoje przedmioty
          </h2>
          <Link to="/profil" className="link-muted">
            Zmień
          </Link>
        </div>
        <ul className="subject-grid">
          {activeSubjects(progress.subjects?.ids).map((id) => {
            const s = SUBJECTS[id];
            const items = itemsIn({ kind: 'subject', subject: s.id });
            const seen = items.filter(({ item }) => progress.items[item.id]?.seen).length;
            const pct = items.length ? Math.round((seen / items.length) * 100) : 0;
            return (
              <li key={s.id}>
                <Link to={`/s/${s.id}`} className="subject-card">
                  <span className="icon-tile">
                    <SubjectIcon subject={s.id} size={26} />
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
