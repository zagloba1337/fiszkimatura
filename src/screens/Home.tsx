import { Bookmark, ChevronRight, CircleUser, Flame, Layers, Swords, Target, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { activeSubjects } from '../content';
import { SUBJECTS } from '../content/subjects';
import { SubjectIcon } from '../components/icons';
import { useAccount } from '../lib/account';
import { dayKey, streakOf, useProgress } from '../lib/progress';

export function Home() {
  const progress = useProgress();
  const account = useAccount();
  const streak = streakOf(progress.days);
  const today = progress.days[dayKey()] ?? 0;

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
          </Link>
          <Link to="/sprint/all" className="btn btn--ghost">
            <Zap aria-hidden size={18} strokeWidth={2.5} />
            Sprint 60 s
          </Link>
        </div>
      </section>

      <ul className="mode-list" aria-label="Więcej">
        <li>
          <Link to="/wyzwanie" className="mode">
            <span className="icon-tile icon-tile--sm">
              <Swords aria-hidden size={22} strokeWidth={2.25} />
            </span>
            <span className="mode__text">
              <span className="mode__name">Wyzwanie</span>
              <span className="mode__desc">Te same pytania dla Ciebie i znajomego, po kodzie</span>
            </span>
            <ChevronRight className="mode__chevron" aria-hidden size={20} strokeWidth={2.5} />
          </Link>
        </li>
        <li>
          <Link to="/zapisane" className="mode">
            <span className="icon-tile icon-tile--sm">
              <Bookmark aria-hidden size={22} strokeWidth={2.25} />
            </span>
            <span className="mode__text">
              <span className="mode__name">Zapisane</span>
              <span className="mode__desc">Karty i pytania, które odłożyłeś na później</span>
            </span>
            <ChevronRight className="mode__chevron" aria-hidden size={20} strokeWidth={2.5} />
          </Link>
        </li>
      </ul>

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
            return (
              <li key={s.id}>
                <Link to={`/s/${s.id}`} className="subject-card">
                  <span className="icon-tile">
                    <SubjectIcon subject={s.id} size={26} />
                  </span>
                  <span className="subject-card__name">{s.name}</span>
                  <span className="subject-card__meta">poziom {s.level}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
