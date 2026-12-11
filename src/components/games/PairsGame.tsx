import { useMemo, useState } from 'react';
import type { Item } from '../../content/schema';
import { recordAnswer } from '../../lib/progress';
import { shuffledIndices } from '../../lib/random';
import { Rich } from '../Rich';

type Pairs = Extract<Item, { type: 'pairs' }>;

/** Dopasuj pary: stuknij element z lewej, potem z prawej. Zaliczone przy maks. 1 pomyłce. */
export function PairsGame({ item, onAnswered }: { item: Pairs; onAnswered?: (ok: boolean) => void }) {
  const left = useMemo(() => shuffledIndices(item.pairs.length), [item]);
  const right = useMemo(() => shuffledIndices(item.pairs.length), [item]);
  const [selected, setSelected] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(() => new Set());
  const [wrong, setWrong] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const done = matched.size === item.pairs.length;

  function pickRight(i: number) {
    if (selected === null || matched.has(i) || done) return;
    if (i === selected) {
      const next = new Set(matched).add(i);
      setMatched(next);
      setSelected(null);
      if (next.size === item.pairs.length) {
        const ok = mistakes <= 1;
        recordAnswer(item.id, ok);
        onAnswered?.(ok);
      }
    } else {
      setMistakes((m) => m + 1);
      setWrong(i);
      window.setTimeout(() => setWrong((w) => (w === i ? null : w)), 400);
    }
  }

  const cls = (i: number, side: 'l' | 'r') =>
    `pair ${matched.has(i) ? 'is-matched' : ''} ${side === 'l' && selected === i ? 'is-selected' : ''} ${side === 'r' && wrong === i ? 'is-wrong' : ''}`;

  return (
    <div className="question">
      <span className="eyebrow">{item.prompt}</span>
      <div className="pairs">
        <div className="pairs__col" role="group" aria-label="Lewa kolumna">
          {left.map((i) => (
            <button
              key={i}
              type="button"
              className={cls(i, 'l')}
              onClick={() => !matched.has(i) && setSelected(i)}
              disabled={matched.has(i)}
              aria-pressed={selected === i}
            >
              <Rich text={item.pairs[i][0]} />
            </button>
          ))}
        </div>
        <div className="pairs__col" role="group" aria-label="Prawa kolumna">
          {right.map((i) => (
            <button key={i} type="button" className={cls(i, 'r')} onClick={() => pickRight(i)} disabled={matched.has(i)}>
              <Rich text={item.pairs[i][1]} />
            </button>
          ))}
        </div>
      </div>
      <p className="muted center" role="status">
        {done
          ? mistakes === 0
            ? 'Bezbłędnie!'
            : `Gotowe — pomyłki: ${mistakes}.`
          : selected === null
            ? 'Wybierz element z lewej kolumny.'
            : 'Teraz dopasuj go z prawej.'}
      </p>
    </div>
  );
}
