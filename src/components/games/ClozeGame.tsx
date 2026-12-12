import { FeedbackTitle } from '../Questions';
import { Fragment, useMemo, useState, type FormEvent } from 'react';
import type { Item } from '../../content/schema';
import { checkGap, parseCloze, type GapResult } from '../../lib/games';
import { recordAnswer } from '../../lib/progress';
import { Rich } from '../Rich';

type Cloze = Extract<Item, { type: 'cloze' }>;

export function ClozeGame({ item, onAnswered }: { item: Cloze; onAnswered?: (ok: boolean) => void }) {
  const segments = useMemo(() => parseCloze(item.text), [item.text]);
  const gaps = segments.filter((s) => s.kind === 'gap');
  const [values, setValues] = useState<string[]>(() => gaps.map(() => ''));
  const [results, setResults] = useState<GapResult[] | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (results) return;
    const r = gaps.map((g, i) => checkGap(values[i], g.kind === 'gap' ? g.answers : []));
    setResults(r);
    const ok = r.every((x) => x !== 'wrong');
    recordAnswer(item.id, ok);
    onAnswered?.(ok);
  }

  const allOk = results?.every((x) => x !== 'wrong');
  const anyLoose = results?.some((x) => x === 'loose');

  return (
    <form className="question" onSubmit={submit}>
      <span className="eyebrow">Uzupełnij lukę</span>
      <p className="cloze">
        {segments.map((s, i) =>
          s.kind === 'text' ? (
            <Fragment key={i}>
              <Rich text={s.text} />
            </Fragment>
          ) : (
            <input
              key={i}
              className={`gap ${results ? `is-${results[s.index]}` : ''}`}
              value={values[s.index]}
              onChange={(e) => setValues((v) => v.map((x, j) => (j === s.index ? e.target.value : x)))}
              disabled={!!results}
              aria-label={`Luka ${s.index + 1}`}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              size={Math.max(6, s.answers[0].length + 1)}
            />
          ),
        )}
      </p>
      {!results ? (
        <button type="submit" className="btn btn--primary" disabled={values.some((v) => !v.trim())}>
          Sprawdź
        </button>
      ) : (
        <div className={`feedback ${allOk ? 'is-correct' : 'is-wrong'}`} role="status">
          <FeedbackTitle correct={!!allOk}>{allOk ? (anyLoose ? 'Dobrze, ale uważaj na polskie znaki' : 'Dobrze!') : 'Nie tym razem'}</FeedbackTitle>
          {!allOk || anyLoose ? (
            <p>
              Poprawnie:{' '}
              {gaps.map((g, i) => (
                <Fragment key={i}>
                  {i > 0 && ', '}
                  <strong>{g.kind === 'gap' ? g.answers[0] : ''}</strong>
                </Fragment>
              ))}
            </p>
          ) : null}
          {item.explanation && <Rich text={item.explanation} block />}
        </div>
      )}
    </form>
  );
}
