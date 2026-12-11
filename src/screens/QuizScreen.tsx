import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef } from '../content';
import { ItemView } from '../components/ItemView';
import { shuffle } from '../lib/random';
import { parseScope, scopeBackLink, scopeLabel } from '../lib/scope';
import { NotFound } from './NotFound';

const QUIZ_LENGTH = 10;

function pickQuestions(pool: ItemRef[]): ItemRef[] {
  return shuffle(pool.filter((r) => r.item.type === 'mcq' || r.item.type === 'tf')).slice(0, QUIZ_LENGTH);
}

export function QuizScreen() {
  const { scope: raw } = useParams();
  const scope = useMemo(() => parseScope(raw), [raw]);
  const pool = useMemo(() => (scope ? itemsIn(scope) : []), [scope]);
  const [round, setRound] = useState(0);
  const questions = useMemo(() => pickQuestions(pool), [pool, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);

  if (!scope) return <NotFound />;
  const back = scopeBackLink(scope);

  if (questions.length === 0) {
    return (
      <main className="page center">
        <p className="muted">W tym zakresie nie ma jeszcze pytań.</p>
        <Link to={back} className="btn btn--ghost">Wróć</Link>
      </main>
    );
  }

  const finished = index >= questions.length;
  const answered = results.length > index;

  function restart() {
    setRound((r) => r + 1);
    setIndex(0);
    setResults([]);
  }

  if (finished) {
    const ok = results.filter(Boolean).length;
    return (
      <main className="page center quiz-end">
        <p className="eyebrow">{scopeLabel(scope)}</p>
        <h1 className="page-title">
          {ok}/{questions.length}
        </h1>
        <p className="muted">{ok === questions.length ? 'Komplet. Pięknie!' : ok >= questions.length / 2 ? 'Dobra robota — jeszcze trochę i będzie komplet.' : 'Warto przewinąć teorię i spróbować jeszcze raz.'}</p>
        <div className="actions">
          <button type="button" className="btn btn--primary" onClick={restart}>Jeszcze raz</button>
          <Link to={back} className="btn btn--ghost">Wróć</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page quiz">
      <div className="quiz-top">
        <Link to={back} className="icon-btn" aria-label="Przerwij quiz">✕</Link>
        <div className="quiz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index}>
          <span style={{ width: `${(index / questions.length) * 100}%` }} />
        </div>
        <span className="muted">{index + 1}/{questions.length}</span>
      </div>
      <ItemView
        key={`${round}-${index}`}
        entry={questions[index]}
        onAnswered={(ok) => setResults((r) => [...r, ok])}
      />
      <div className="quiz-next">
        <button type="button" className="btn btn--primary btn--block" disabled={!answered} onClick={() => setIndex((i) => i + 1)}>
          {index + 1 === questions.length ? 'Wynik' : 'Dalej'}
        </button>
      </div>
    </main>
  );
}
