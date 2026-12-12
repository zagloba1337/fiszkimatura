import { ChevronRight, GalleryVerticalEnd, Layers, Link2, ListChecks, ListOrdered, TextCursorInput, Zap, type LucideIcon } from 'lucide-react';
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
  icon: LucideIcon;
}

const SESSION_ICONS: Record<SessionMode, LucideIcon> = { quiz: ListChecks, luki: TextCursorInput, pary: Link2, kolejnosc: ListOrdered };

/** Wszystkie tryby nauki dla zakresu; tryby bez treści są ukrywane. */
export function ModeList({ scope }: { scope: Scope }) {
  const progress = useProgress();
  const items = itemsIn(scope);
  const param = scopeParam(scope);
  const plan = planReview(items, progress);
  const flashcards = countTypes(items, ['flashcard']);
  const quizQs = countTypes(items, ['mcq', 'tf']);

  const modes: Mode[] = [
    { to: `/feed/${param}`, name: 'Feed', desc: 'Teoria i pytania — częściej to, czego jeszcze nie umiesz', primary: true, icon: GalleryVerticalEnd },
  ];
  if (flashcards > 0) {
    const todo = plan.due.length + plan.fresh.length;
    modes.push({
      to: `/review/${param}`,
      name: 'Powtórki fiszek',
      desc: todo > 0 ? `${plan.due.length} do powtórki · ${plan.fresh.length} nowych` : 'Na dziś wszystko powtórzone',
      badge: todo > 0 ? String(todo) : undefined,
      icon: Layers,
    });
  }
  if (quizQs >= 4) {
    const best = progress.best[`sprint:${param}`];
    modes.push({ to: `/sprint/${param}`, name: 'Sprint 60 s', desc: best ? `Rekord: ${best} pkt` : 'Ile zdążysz w minutę?', icon: Zap });
  }
  for (const m of Object.keys(SESSION_MODES) as SessionMode[]) {
    const meta = SESSION_MODES[m];
    const n = countTypes(items, meta.types);
    if (n > 0) modes.push({ to: sessionLink(m, scope), name: meta.title, desc: `${meta.desc} · ${n}`, icon: SESSION_ICONS[m] });
  }

  return (
    <ul className="mode-list">
      {modes.map((m) => (
        <li key={m.to}>
          <Link to={m.to} className={`mode ${m.primary ? 'mode--primary' : ''}`}>
            <span className="icon-tile icon-tile--sm">
              <m.icon aria-hidden size={22} strokeWidth={2.25} />
            </span>
            <span className="mode__text">
              <span className="mode__name">
                {m.name}
                {m.badge && <span className="count-badge" aria-label={`${m.badge} do zrobienia`}>{m.badge}</span>}
              </span>
              <span className="mode__desc">{m.desc}</span>
            </span>
            <ChevronRight className="mode__chevron" aria-hidden size={20} strokeWidth={2.5} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
