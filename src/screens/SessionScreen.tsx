import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef, type Scope } from '../content';
import { ItemView } from '../components/ItemView';
import { isSessionMode, SESSION_MODES, type SessionMode } from '../lib/modes';
import { advance, getProgress } from '../lib/progress';
import { pickByNeed } from '../lib/queue';
import { parseScope, scopeBackLink, scopeLabel } from '../lib/scope';
import { NotFound } from './NotFound';

/** Seria pozycji jednego rodzaju (quiz, luki, pary, kolejność) z wynikiem na końcu. */
export function SessionScreen({ fixedMode }: { fixedMode?: SessionMode }) {
  const { mode: rawMode, scope: raw } = useParams();
  const mode = fixedMode ?? rawMode;
  const scope = useMemo(() => parseScope(raw), [raw]);
  if (!scope || !isSessionMode(mode)) return <NotFound />;
  return <Session key={`${mode}-${raw}`} mode={mode} scope={scope} />;
}

/** Najpierw to, czego nie umiesz, potem nowe — ten sam model wiedzy co w feedzie. */
function pick(pool: ItemRef[], mode: SessionMode): ItemRef[] {
  const { types, length } = SESSION_MODES[mode];
  return pickByNeed(pool.filter((r) => types.includes(r.item.type)), getProgress(), length);
}

function Session({ mode, scope }: { mode: SessionMode; scope: Scope }) {
  const pool = useMemo(() => itemsIn(scope), [scope]);
  const [round, setRound] = useState(0);
  const questions = useMemo(() => pick(pool, mode), [pool, mode, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const back = scopeBackLink(scope);
  const meta = SESSION_MODES[mode];

  if (questions.length === 0) {
    return (
      <main className="page center">
        <h1 className="page-title">Pusto</h1>
        <p className="muted">
          W tym zakresie nie ma jeszcze zadań typu „{meta.title}”.
        </p>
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
    const n = questions.length;
    return (
      <main className="page center quiz-end">
        <p className="eyebrow">{meta.title} · {scopeLabel(scope)}</p>
        <h1 className="page-title">{ok}/{n}</h1>
        <p className="muted">
          {ok === n ? 'Komplet. Pięknie!' : ok >= n / 2 ? 'Dobra robota. Jeszcze trochę i będzie komplet.' : 'Warto przewinąć teorię i spróbować jeszcze raz.'}
        </p>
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
        <Link to={back} className="icon-btn" aria-label="Przerwij"><X aria-hidden strokeWidth={2.5} /></Link>
        <div className="quiz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index}>
          <span style={{ width: `${(index / questions.length) * 100}%` }} />
        </div>
      </div>
      <ItemView key={`${round}-${index}`} entry={questions[index]} onAnswered={(ok) => {
        advance();
        setResults((r) => [...r, ok]);
      }} />
      <div className="quiz-next">
        <button type="button" className="btn btn--primary btn--block" disabled={!answered} onClick={() => setIndex((i) => i + 1)}>
          {index + 1 === questions.length ? 'Wynik' : 'Dalej'}
        </button>
      </div>
    </main>
  );
}
