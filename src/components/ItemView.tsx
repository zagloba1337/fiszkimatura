import type { ItemRef } from '../content';
import { TheoryCard, FlashcardView } from './Cards';
import { ItemFooter } from './ItemFooter';
import { McqQuestion, TfQuestion } from './Questions';
import { SubjectChip, subjectStyle } from './SubjectChip';

/** Typy pozycji, które umie pokazać feed (reszta dojdzie z minigrami w etapie 1). */
export const FEED_TYPES = new Set(['card', 'mcq', 'tf', 'flashcard']);

export function ItemView({ entry, onAnswered }: { entry: ItemRef; onAnswered?: (correct: boolean) => void }) {
  const { item, topic } = entry;
  let body;
  switch (item.type) {
    case 'card':
      body = <TheoryCard item={item} />;
      break;
    case 'mcq':
      body = <McqQuestion item={item} onAnswered={onAnswered} />;
      break;
    case 'tf':
      body = <TfQuestion item={item} onAnswered={onAnswered} />;
      break;
    case 'flashcard':
      body = <FlashcardView item={item} onGraded={onAnswered} />;
      break;
    default:
      body = <p className="muted">Ten format pojawi się wkrótce.</p>;
  }
  return (
    <article className="item" style={subjectStyle(topic.subject)}>
      <header className="item__head">
        <SubjectChip subject={topic.subject} />
        <span className="item__topic">{topic.title}</span>
      </header>
      {body}
      <ItemFooter item={item} topic={topic} />
    </article>
  );
}
