import { CircleCheck, CircleX } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import type { Item } from '../content/schema';
import { recordAnswer } from '../lib/progress';
import { shuffledIndices } from '../lib/random';
import { Rich } from './Rich';

type Mcq = Extract<Item, { type: 'mcq' }>;
type Tf = Extract<Item, { type: 'tf' }>;

interface QuestionProps<T> {
  item: T;
  onAnswered?: (correct: boolean) => void;
}

/** Nagłówek informacji zwrotnej z ikoną — wspólny dla pytań i minigier. */
export function FeedbackTitle({ correct, children }: { correct: boolean; children: ReactNode }) {
  return (
    <strong className="feedback__title">
      {correct ? <CircleCheck aria-hidden size={22} strokeWidth={2.5} /> : <CircleX aria-hidden size={22} strokeWidth={2.5} />}
      {children}
    </strong>
  );
}

function Feedback({ correct, explanation }: { correct: boolean; explanation: string }) {
  return (
    <div className={`feedback ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
      <FeedbackTitle correct={correct}>{correct ? 'Dobrze!' : 'Nie tym razem'}</FeedbackTitle>
      <Rich text={explanation} block />
    </div>
  );
}

export function McqQuestion({ item, onAnswered, order: fixed }: QuestionProps<Mcq> & { order?: number[] }) {
  const order = useMemo(() => fixed ?? shuffledIndices(item.options.length), [item, fixed]);
  const [chosen, setChosen] = useState<number | null>(null);
  const done = chosen !== null;

  function choose(i: number) {
    if (done) return;
    setChosen(i);
    const ok = i === item.answer;
    recordAnswer(item.id, ok);
    onAnswered?.(ok);
  }

  return (
    <div className="question">
      <p className="question__prompt">
        <Rich text={item.question} />
      </p>
      <div className="options" role="group" aria-label="Odpowiedzi">
        {order.map((i, pos) => {
          const state = !done ? '' : i === item.answer ? 'is-correct' : i === chosen ? 'is-wrong' : 'is-dim';
          return (
            <button key={i} type="button" className={`option ${state}`} onClick={() => choose(i)} disabled={done}>
              <span className="option__key" aria-hidden>
                {String.fromCharCode(65 + pos)}
              </span>
              <Rich text={item.options[i]} />
            </button>
          );
        })}
      </div>
      {done && <Feedback correct={chosen === item.answer} explanation={item.explanation} />}
    </div>
  );
}

export function TfQuestion({ item, onAnswered }: QuestionProps<Tf>) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const done = chosen !== null;

  function choose(v: boolean) {
    if (done) return;
    setChosen(v);
    const ok = v === item.answer;
    recordAnswer(item.id, ok);
    onAnswered?.(ok);
  }

  const cls = (v: boolean) => (!done ? '' : v === item.answer ? 'is-correct' : v === chosen ? 'is-wrong' : 'is-dim');

  return (
    <div className="question">
      <span className="eyebrow">Prawda czy fałsz?</span>
      <p className="question__prompt">
        <Rich text={item.statement} />
      </p>
      <div className="options options--row" role="group" aria-label="Odpowiedź">
        <button type="button" className={`option option--center ${cls(true)}`} onClick={() => choose(true)} disabled={done}>
          Prawda
        </button>
        <button type="button" className={`option option--center ${cls(false)}`} onClick={() => choose(false)} disabled={done}>
          Fałsz
        </button>
      </div>
      {done && <Feedback correct={chosen === item.answer} explanation={item.explanation} />}
    </div>
  );
}
