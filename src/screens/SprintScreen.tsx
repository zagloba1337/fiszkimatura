import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef, type Scope } from '../content';
import { Rich } from '../components/Rich';
import { SubjectChip, subjectStyle } from '../components/SubjectChip';
import { advance, getProgress, recordAnswer, saveBest, useProgress } from '../lib/progress';
import { pickByNeed } from '../lib/queue';
import { shuffle, shuffledIndices } from '../lib/random';
import { parseScope, scopeBackLink, scopeLabel, scopeParam } from '../lib/scope';
import { multiplierFor, scoreAnswer, SPRINT_SECONDS } from '../lib/sprint';
import { NotFound } from './NotFound';

const MIN_QUESTIONS = 4;
const FLASH_MS = 280;

export function SprintScreen() {
  const { scope: raw } = useParams();
  const scope = useMemo(() => parseScope(raw), [raw]);
  if (!scope) return <NotFound />;
  return <Sprint key={raw} scope={scope} />;
}

type Phase = 'intro' | 'run' | 'end';
interface Miss {
  entry: ItemRef;
  given: string;
}

function Sprint({ scope }: { scope: Scope }) {
  const pool = useMemo(() => itemsIn(scope).filter((r) => r.item.type === 'mcq' || r.item.type === 'tf'), [scope]);
  const bestKey = `sprint:${scopeParam(scope)}`;
  const best = useProgress().best[bestKey] ?? 0;
  const back = scopeBackLink(scope);

  const [phase, setPhase] = useState<Phase>('intro');
  const [deck, setDeck] = useState<ItemRef[]>([]);
  const [pos, setPos] = useState(0);
  const [game, setGame] = useState({ score: 0, streak: 0 });
  const [counts, setCounts] = useState({ ok: 0, all: 0 });
  const [misses, setMisses] = useState<Miss[]>([]);
  const [flash, setFlash] = useState<{ choice: number | boolean; correct: boolean } | null>(null);
  const [left, setLeft] = useState(SPRINT_SECONDS * 1000);
  const [record, setRecord] = useState(false);
  const endAt = useRef(0);
  const finalScore = useRef(0);
  finalScore.current = game.score;

  function start() {
    // Najpierw to, co nowe albo do powtórki; reszta (już umiana) dopiero gdy tamtego zabraknie.
    const first = pickByNeed(pool, getProgress(), pool.length);
    const firstIds = new Set(first.map((r) => r.item.id));
    setDeck([...first, ...shuffle(pool.filter((r) => !firstIds.has(r.item.id)))]);
    setPos(0);
    setGame({ score: 0, streak: 0 });
    setCounts({ ok: 0, all: 0 });
    setMisses([]);
    setFlash(null);
    setRecord(false);
    endAt.current = Date.now() + SPRINT_SECONDS * 1000;
    setLeft(SPRINT_SECONDS * 1000);
    setPhase('run');
  }

  useEffect(() => {
    if (phase !== 'run') return;
    const t = window.setInterval(() => {
      const ms = endAt.current - Date.now();
      setLeft(Math.max(0, ms));
      if (ms <= 0) {
        window.clearInterval(t);
        setRecord(saveBest(bestKey, finalScore.current));
        setPhase('end');
      }
    }, 100);
    return () => window.clearInterval(t);
  }, [phase, bestKey]);

  const entry = deck[pos];

  function answer(choice: number | boolean, correct: boolean, given: string) {
    if (flash || phase !== 'run') return;
    setFlash({ choice, correct });
    advance();
    recordAnswer(entry.item.id, correct);
    setGame((g) => scoreAnswer(g, correct));
    setCounts((c) => ({ ok: c.ok + (correct ? 1 : 0), all: c.all + 1 }));
    if (!correct) setMisses((m) => [...m, { entry, given }]);
    window.setTimeout(() => {
      setFlash(null);
      setPos((p) => p + 1);
    }, FLASH_MS);
  }

  // Talia bez końca: zanim pytania się skończą, dokładamy przetasowaną pulę.
  useEffect(() => {
    if (phase === 'run' && pos >= deck.length - 2) setDeck((d) => [...d, ...shuffle(pool)]);
  }, [phase, pos, deck.length, pool]);

  if (pool.length < MIN_QUESTIONS) {
    return (
      <main className="page center">
        <p className="muted">Do sprintu potrzeba co najmniej {MIN_QUESTIONS} pytań w tym zakresie.</p>
        <Link to={back} className="btn btn--ghost">Wróć</Link>
      </main>
    );
  }

  if (phase === 'intro') {
    return (
      <main className="page center quiz-end">
        <p className="eyebrow">Sprint · {scopeLabel(scope)}</p>
        <h1 className="page-title">{SPRINT_SECONDS} sekund</h1>
        <p className="muted">Odpowiadaj jak najszybciej. Trzy trafienia z rzędu podbijają mnożnik punktów, a pomyłka go zeruje.</p>
        {best > 0 && <p>Twój rekord: <strong>{best}</strong></p>}
        <div className="actions">
          <button type="button" className="btn btn--primary btn--lg" onClick={start}>Start</button>
          <Link to={back} className="btn btn--ghost btn--lg">Wróć</Link>
        </div>
      </main>
    );
  }

  if (phase === 'end') {
    return (
      <main className="page sprint-end">
        <div className="center">
          <p className="eyebrow">Koniec czasu</p>
          <h1 className="page-title sprint-score">{game.score}</h1>
          <p className="muted">
            {record ? 'Nowy rekord!' : `Rekord: ${best}`} · trafienia {counts.ok}/{counts.all}
          </p>
        </div>
        <div className="actions actions--center">
          <button type="button" className="btn btn--primary" onClick={start}>Jeszcze raz</button>
          <Link to={back} className="btn btn--ghost">Wróć</Link>
        </div>
        {misses.length > 0 && (
          <section className="misses" aria-labelledby="misses-h">
            <h2 id="misses-h" className="section-title">Do poprawki</h2>
            {misses.map(({ entry: e, given }, i) => (
              <article key={i} className="item" style={subjectStyle(e.topic.subject)}>
                <Rich text={e.item.type === 'mcq' ? e.item.question : e.item.type === 'tf' ? e.item.statement : ''} className="miss__q" />
                <p className="muted">Twoja odpowiedź: <Rich text={given} /></p>
                <p>Poprawnie: <strong><Rich text={correctText(e)} /></strong></p>
                <Rich text={e.item.type === 'mcq' || e.item.type === 'tf' ? e.item.explanation : ''} block />
              </article>
            ))}
          </section>
        )}
      </main>
    );
  }

  const seconds = Math.ceil(left / 1000);
  const mult = multiplierFor(game.streak);

  return (
    <main className="page quiz sprint" style={subjectStyle(entry.topic.subject)}>
      <div className="quiz-top">
        <Link to={back} className="icon-btn" aria-label="Przerwij sprint"><X aria-hidden strokeWidth={2.5} /></Link>
        <div className={`quiz-progress sprint-time ${seconds <= 10 ? 'is-low' : ''}`} role="timer" aria-label={`Zostało ${seconds} s`}>
          <span style={{ width: `${(left / (SPRINT_SECONDS * 1000)) * 100}%` }} />
        </div>
        <span className="sprint-secs">{seconds}s</span>
      </div>
      <div className="sprint-hud">
        <span className="sprint-points">{game.score} pkt</span>
        {mult > 1 && <span key={mult} className="combo">×{mult}</span>}
      </div>
      <SprintQuestion key={`${pos}-${entry.item.id}`} entry={entry} flash={flash} onAnswer={answer} />
    </main>
  );
}

function correctText({ item }: ItemRef): string {
  if (item.type === 'mcq') return item.options[item.answer];
  if (item.type === 'tf') return item.answer ? 'Prawda' : 'Fałsz';
  return '';
}

function SprintQuestion({
  entry,
  flash,
  onAnswer,
}: {
  entry: ItemRef;
  flash: { choice: number | boolean; correct: boolean } | null;
  onAnswer: (choice: number | boolean, correct: boolean, given: string) => void;
}) {
  const { item } = entry;
  const order = useMemo(() => (item.type === 'mcq' ? shuffledIndices(item.options.length) : []), [item]);
  const cls = (choice: number | boolean, isAnswer: boolean) =>
    !flash ? '' : isAnswer ? 'is-correct' : flash.choice === choice ? 'is-wrong' : 'is-dim';

  return (
    <article className={`item sprint-card ${flash ? (flash.correct ? 'flash-ok' : 'flash-bad') : ''}`}>
      <header className="item__head">
        <SubjectChip subject={entry.topic.subject} />
      </header>
      {item.type === 'tf' && (
        <div className="question">
          <span className="eyebrow">Prawda czy fałsz?</span>
          <p className="question__prompt"><Rich text={item.statement} /></p>
          <div className="options options--row">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" className={`option option--center ${cls(v, v === item.answer)}`} onClick={() => onAnswer(v, v === item.answer, v ? 'Prawda' : 'Fałsz')}>
                {v ? 'Prawda' : 'Fałsz'}
              </button>
            ))}
          </div>
        </div>
      )}
      {item.type === 'mcq' && (
        <div className="question">
          <p className="question__prompt"><Rich text={item.question} /></p>
          <div className="options">
            {order.map((i) => (
              <button key={i} type="button" className={`option ${cls(i, i === item.answer)}`} onClick={() => onAnswer(i, i === item.answer, item.options[i])}>
                <Rich text={item.options[i]} />
              </button>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
