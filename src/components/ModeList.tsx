import { Link } from 'react-router-dom';
import { itemsIn, type Scope } from '../content';
import { countTypes, SESSION_MODES, sessionLink, type SessionMode } from '../lib/modes';
import { useProgress } from '../lib/progress';
import { planReview } from '../lib/review';
import { scopeParam } from '../lib/scope';

interface Mode {
  to: string;
  name: string;
  desc: string;
  primary?: boolean;
  badge?: string;
}

/** Wszystkie tryby nauki dla zakresu; tryby bez treści są ukrywane. */
export function ModeList({ scope }: { scope: Scope }) {
  const progress = useProgress();
  const items = itemsIn(scope);
  const param = scopeParam(scope);
  const plan = planReview(items, progress);
  const flashcards = countTypes(items, ['flashcard']);
  const quizQs = countTypes(items, ['mcq', 'tf']);

  const modes: Mode[] = [
    { to: `/feed/${param}`, name: 'Feed', desc: 'Karty z teorią przeplatane pytaniami i minigrami', primary: true },
  ];
  if (flashcards > 0) {
    const todo = plan.due.length + plan.fresh.length;
    modes.push({
      to: `/review/${param}`,
      name: 'Powtórki fiszek',
      desc: todo > 0 ? `${plan.due.length} do powtórki · ${plan.fresh.length} nowych` : 'Na dziś wszystko powtórzone',
      badge: todo > 0 ? String(todo) : undefined,
    });
  }
  if (quizQs >= 4) {
    const best = progress.best[`sprint:${param}`];
    modes.push({ to: `/sprint/${param}`, name: 'Sprint 60 s', desc: best ? `Rekord: ${best} pkt` : 'Ile zdążysz w minutę?' });
  }
  for (const m of Object.keys(SESSION_MODES) as SessionMode[]) {
    const meta = SESSION_MODES[m];
    const n = countTypes(items, meta.types);
    if (n > 0) modes.push({ to: sessionLink(m, scope), name: meta.title, desc: `${meta.desc} · ${n}` });
  }

  return (
    <ul className="mode-list">
      {modes.map((m) => (
        <li key={m.to}>
          <Link to={m.to} className={`mode ${m.primary ? 'mode--primary' : ''}`}>
            <span className="mode__name">
              {m.name}
              {m.badge && <span className="count-badge" aria-label={`${m.badge} do zrobienia`}>{m.badge}</span>}
            </span>
            <span className="mode__desc">{m.desc}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
