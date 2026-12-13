import type { ItemRef } from '../content';
import { TheoryCard, FlashcardView } from './Cards';
import { ItemFooter } from './ItemFooter';
import { SaveButton } from './SaveButton';
import { McqQuestion, TfQuestion } from './Questions';
import { SubjectChip, subjectStyle } from './SubjectChip';
import { ClozeGame } from './games/ClozeGame';
import { OrderGame } from './games/OrderGame';
import { PairsGame } from './games/PairsGame';

/** Typy pozycji pokazywane w feedzie — wszystkie, żeby przewijanie było urozmaicone. */
export const FEED_TYPES = new Set(['card', 'mcq', 'tf', 'flashcard', 'cloze', 'pairs', 'order']);

interface ItemViewProps {
  entry: ItemRef;
  onAnswered?: (correct: boolean) => void;
  /** stała kolejność odpowiedzi ABCD (wyzwanie: u obu graczy taka sama) */
  optionOrder?: number[];
  /** bez przycisku „Zapisz” (np. w wyzwaniu, żeby nie rozpraszał) */
  hideSave?: boolean;
}

export function ItemView({ entry, onAnswered, optionOrder, hideSave }: ItemViewProps) {
  const { item, topic } = entry;
  let body;
  switch (item.type) {
    case 'card':
      body = <TheoryCard item={item} />;
      break;
    case 'mcq':
      body = <McqQuestion item={item} onAnswered={onAnswered} order={optionOrder} />;
      break;
    case 'tf':
      body = <TfQuestion item={item} onAnswered={onAnswered} />;
      break;
    case 'flashcard':
      body = <FlashcardView item={item} onGraded={onAnswered} />;
      break;
    case 'cloze':
      body = <ClozeGame item={item} onAnswered={onAnswered} />;
      break;
    case 'pairs':
      body = <PairsGame item={item} onAnswered={onAnswered} />;
      break;
    case 'order':
      body = <OrderGame item={item} onAnswered={onAnswered} />;
      break;
  }
  return (
    <article className="item" style={subjectStyle(topic.subject)}>
      <header className="item__head">
        <SubjectChip subject={topic.subject} />
        <span className="item__topic">{topic.title}</span>
        {!hideSave && <SaveButton id={item.id} />}
      </header>
      {body}
      <ItemFooter item={item} topic={topic} />
    </article>
  );
}
