import { useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef, type Scope } from '../content';
import { FlipCard } from '../components/Cards';
import { ItemFooter } from '../components/ItemFooter';
import { SubjectChip, subjectStyle } from '../components/SubjectChip';
import { getProgress, gradeCard } from '../lib/progress';
import { planReview } from '../lib/review';
import { formatIn, previewDue, Rating, type Grade } from '../lib/srs';
import { parseScope, scopeBackLink, scopeLabel } from '../lib/scope';
import { NotFound } from './NotFound';

const GRADES: { grade: Grade; label: string; cls: string }[] = [
  { grade: Rating.Again, label: 'Nie pamiętam', cls: 'grade--again' },
  { grade: Rating.Hard, label: 'Trudne', cls: 'grade--hard' },
  { grade: Rating.Good, label: 'Dobrze', cls: 'grade--good' },
  { grade: Rating.Easy, label: 'Łatwe', cls: 'grade--easy' },
];

/** Karta, która po ocenie wraca w ciągu tylu minut, zostaje w bieżącej sesji. */
const REQUEUE_WINDOW = 20 * 60 * 1000;

export function ReviewScreen() {
  const { scope: raw } = useParams();
  const scope = useMemo(() => parseScope(raw), [raw]);
  if (!scope) return <NotFound />;
  return <Review key={raw} scope={scope} />;
}

function Review({ scope }: { scope: Scope }) {
  // Plan liczymy raz na wejście — kolejność nie skacze w trakcie sesji.
  const plan = useMemo(() => planReview(itemsIn(scope), getProgress()), [scope]);
  const [queue, setQueue] = useState<ItemRef[]>(() => [...plan.due, ...plan.fresh]);
  const [flipped, setFlipped] = useState(false);
  const done = useRef(0);
  const back = scopeBackLink(scope);
  const current = queue[0];

  function grade(g: Grade) {
    const id = current.item.id;
    gradeCard(id, g);
    done.current++;
    const due = getProgress().srs[id]?.due ?? 0;
    setQueue((q) => {
      const rest = q.slice(1);
      return due - Date.now() < REQUEUE_WINDOW ? [...rest, q[0]] : rest;
    });
    setFlipped(false);
  }

  if (!current) {
    const nextDue = planReview(itemsIn(scope), getProgress()).nextDue;
    return (
      <main className="page center quiz-end">
        <p className="eyebrow">{scopeLabel(scope)}</p>
        <h1 className="page-title">{done.current > 0 ? 'Na dziś koniec powtórek' : 'Nic do powtórki'}</h1>
        <p className="muted">
          {done.current > 0 && `Ocenione fiszki: ${done.current}. `}
          {nextDue ? `Następne powtórki za ${formatIn(nextDue - Date.now())}.` : 'Nowe fiszki pojawią się, gdy dojdą treści.'}
        </p>
        <Link to={back} className="btn btn--primary">Wróć</Link>
      </main>
    );
  }

  const previews = previewDue(getProgress().srs[current.item.id]);
  const item = current.item;
  if (item.type !== 'flashcard') return null;

  return (
    <main className="page quiz" style={subjectStyle(current.topic.subject)}>
      <div className="quiz-top">
        <Link to={back} className="icon-btn" aria-label="Zakończ powtórki"><X aria-hidden strokeWidth={2.5} /></Link>
        <span className="feed-bar__title">Powtórki · {scopeLabel(scope)}</span>
        <span className="muted" aria-label="Zostało w tej sesji">{queue.length}</span>
      </div>
      <article className="item">
        <header className="item__head">
          <SubjectChip subject={current.topic.subject} />
          <span className="item__topic">{current.topic.title}</span>
        </header>
        <FlipCard item={item} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
        <ItemFooter item={item} topic={current.topic} />
      </article>
      <div className="quiz-next">
        {!flipped ? (
          <button type="button" className="btn btn--primary btn--block" onClick={() => setFlipped(true)}>
            Pokaż odpowiedź
          </button>
        ) : (
          <div className="grades" role="group" aria-label="Jak dobrze pamiętasz?">
            {GRADES.map(({ grade: g, label, cls }) => (
              <button key={g} type="button" className={`grade ${cls}`} onClick={() => grade(g)}>
                <span className="grade__label">{label}</span>
                <span className="grade__when">{formatIn(previews[g] - Date.now())}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
