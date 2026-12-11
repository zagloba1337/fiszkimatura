import { useState } from 'react';
import type { Item } from '../content/schema';
import { recordAnswer } from '../lib/progress';
import { Rich } from './Rich';

type Card = Extract<Item, { type: 'card' }>;
type Flashcard = Extract<Item, { type: 'flashcard' }>;

export function TheoryCard({ item }: { item: Card }) {
  return (
    <div className="theory">
      <h2 className="theory__title">
        <Rich text={item.title} />
      </h2>
      <Rich text={item.body} block className="prose" />
    </div>
  );
}

export function FlashcardView({ item, onGraded }: { item: Flashcard; onGraded?: (known: boolean) => void }) {
  const [flipped, setFlipped] = useState(false);
  const [graded, setGraded] = useState<boolean | null>(null);

  function grade(known: boolean) {
    setGraded(known);
    recordAnswer(item.id, known);
    onGraded?.(known);
  }

  return (
    <div className="flashcard-wrap">
      <button
        type="button"
        className={`flashcard ${flipped ? 'is-flipped' : ''}`}
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? 'Pokaż przód fiszki' : 'Odwróć fiszkę'}
      >
        <span className="flashcard__face flashcard__front">
          <span className="eyebrow">Fiszka · dotknij, aby odwrócić</span>
          <Rich text={item.front} block className="flashcard__text" />
        </span>
        <span className="flashcard__face flashcard__back" aria-hidden={!flipped}>
          <Rich text={item.front} className="eyebrow" />
          <Rich text={item.back} block className="prose" />
        </span>
      </button>
      {flipped && graded === null && (
        <div className="options options--row">
          <button type="button" className="option option--center is-wrong-soft" onClick={() => grade(false)}>
            Jeszcze nie umiem
          </button>
          <button type="button" className="option option--center is-correct-soft" onClick={() => grade(true)}>
            Umiem
          </button>
        </div>
      )}
      {graded !== null && (
        <p className="muted center" role="status">
          {graded ? 'Super, zapisane.' : 'Zapisane — pokażemy ją częściej.'}
        </p>
      )}
    </div>
  );
}
