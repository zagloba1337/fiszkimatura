import { FeedbackTitle } from '../Questions';
import { useMemo, useState } from 'react';
import type { Item } from '../../content/schema';
import { checkOrder } from '../../lib/games';
import { recordAnswer } from '../../lib/progress';
import { shuffle } from '../../lib/random';
import { Rich } from '../Rich';

type Order = Extract<Item, { type: 'order' }>;

/** Ułóż w kolejności: stukaj elementy po kolei; stuknięcie ułożonego cofa go do puli. */
export function OrderGame({ item, onAnswered }: { item: Order; onAnswered?: (ok: boolean) => void }) {
  const pool = useMemo(() => {
    // tasujemy tak długo, aż kolejność różni się od poprawnej (dla ≥3 elementów zawsze się da)
    const idx = item.items.map((_, i) => i);
    let s = shuffle(idx);
    for (let n = 0; n < 10 && checkOrder(s, item.items); n++) s = shuffle(idx);
    return s;
  }, [item]);
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const compact = item.items.every((x) => x.length <= 14);

  function check() {
    const ok = checkOrder(picked, item.items);
    setResult(ok);
    recordAnswer(item.id, ok);
    onAnswered?.(ok);
  }

  const chip = compact ? 'chip-btn' : 'chip-btn chip-btn--row';

  return (
    <div className="question">
      <span className="eyebrow">{item.prompt}</span>
      <ol className={`order-answer ${compact ? 'is-compact' : ''} ${result === null ? '' : result ? 'is-correct' : 'is-wrong'}`} aria-label="Twoja kolejność">
        {picked.length === 0 && <li className="order-answer__empty muted">Stukaj elementy poniżej po kolei</li>}
        {picked.map((i, pos) => (
          <li key={i}>
            <button
              type="button"
              className={chip}
              disabled={result !== null}
              onClick={() => setPicked((p) => p.filter((x) => x !== i))}
              aria-label={`Pozycja ${pos + 1}: ${item.items[i]} — stuknij, by cofnąć`}
            >
              {!compact && <span className="chip-btn__num">{pos + 1}</span>}
              <Rich text={item.items[i]} />
            </button>
          </li>
        ))}
      </ol>
      {result === null && (
        <div className={`order-pool ${compact ? 'is-compact' : ''}`} role="group" aria-label="Elementy do ułożenia">
          {pool
            .filter((i) => !picked.includes(i))
            .map((i) => (
              <button key={i} type="button" className={chip} onClick={() => setPicked((p) => [...p, i])}>
                <Rich text={item.items[i]} />
              </button>
            ))}
        </div>
      )}
      {result === null ? (
        <button type="button" className="btn btn--primary" disabled={picked.length !== item.items.length} onClick={check}>
          Sprawdź
        </button>
      ) : (
        <div className={`feedback ${result ? 'is-correct' : 'is-wrong'}`} role="status">
          <FeedbackTitle correct={result}>{result ? 'Dobrze!' : 'Poprawna kolejność:'}</FeedbackTitle>
          {!result && (
            <ol className="order-solution">
              {item.items.map((x, i) => (
                <li key={i}>
                  <Rich text={x} />
                </li>
              ))}
            </ol>
          )}
          {item.explanation && <Rich text={item.explanation} block />}
        </div>
      )}
    </div>
  );
}
