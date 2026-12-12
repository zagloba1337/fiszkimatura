import { useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef, type Scope } from '../content';
import { FlipCard } from '../components/Cards';
import { ItemFooter } from '../components/ItemFooter';
import { SubjectChip, subjectStyle } from '../components/SubjectChip';
import { advance, getProgress, recordAnswer } from '../lib/progress';
import { planReview } from '../lib/review';
import { parseScope, scopeBackLink, scopeLabel } from '../lib/scope';
import { NotFound } from './NotFound';

const GRADES: { known: boolean; label: string; when: string; cls: string }[] = [
  { known: false, label: 'Nie pamiętam', when: 'wróci niedługo', cls: 'grade--again' },
  { known: true, label: 'Pamiętam', when: 'wróci później', cls: 'grade--good' },
];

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

  // Ocena ustawia termin powtórki; w tej sesji fiszka już nie wraca.
  function grade(known: boolean) {
    advance();
    recordAnswer(current.item.id, known);
    done.current++;
    setQueue((q) => q.slice(1));
    setFlipped(false);
  }

  if (!current) {
    return (
      <main className="page center quiz-end">
        <p className="eyebrow">{scopeLabel(scope)}</p>
        <h1 className="page-title">{done.current > 0 ? 'Na dziś koniec powtórek' : 'Nic do powtórki'}</h1>
        <p className="muted">Fiszki wrócą same, kiedy przyjdzie na nie pora. W międzyczasie możesz przewijać feed.</p>
        <Link to={back} className="btn btn--primary">Wróć</Link>
      </main>
    );
  }

  const item = current.item;
  if (item.type !== 'flashcard') return null;

  return (
    <main className="page quiz" style={subjectStyle(current.topic.subject)}>
      <div className="quiz-top">
        <Link to={back} className="icon-btn" aria-label="Zakończ powtórki"><X aria-hidden strokeWidth={2.5} /></Link>
        <span className="feed-bar__title">Powtórki · {scopeLabel(scope)}</span>
        <span aria-hidden />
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
            {GRADES.map(({ known, label, when, cls }) => (
              <button key={label} type="button" className={`grade ${cls}`} onClick={() => grade(known)}>
                <span className="grade__label">{label}</span>
                <span className="grade__when">{when}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
