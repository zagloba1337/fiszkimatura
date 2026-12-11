import { Link, useParams } from 'react-router-dom';
import { countByType, getTopic, itemsIn } from '../content';
import { SUBJECTS } from '../content/subjects';
import { subjectStyle } from '../components/SubjectChip';
import { BackLink } from '../components/BackLink';
import { NotFound } from './NotFound';

export function TopicScreen() {
  const { topicId } = useParams();
  const topic = topicId ? getTopic(topicId) : undefined;
  if (!topic) return <NotFound />;
  const counts = countByType(itemsIn({ kind: 'topic', topicId: topic.id }));
  const quizCount = (counts.mcq ?? 0) + (counts.tf ?? 0);
  const gameCount = (counts.cloze ?? 0) + (counts.pairs ?? 0) + (counts.order ?? 0);

  return (
    <main className="page" style={subjectStyle(topic.subject)}>
      <BackLink to={`/s/${topic.subject}`} label={SUBJECTS[topic.subject].name} />
      <h1 className="page-title subj-accent">{topic.title}</h1>
      {topic.cke && <p className="muted">Wymagania CKE: {topic.cke}</p>}

      <ul className="mode-list">
        <li>
          <Link to={`/feed/t-${topic.id}`} className="mode mode--primary">
            <span className="mode__name">Feed</span>
            <span className="mode__desc">Karty z teorią przeplatane pytaniami</span>
          </Link>
        </li>
        {quizCount > 0 && (
          <li>
            <Link to={`/quiz/t-${topic.id}`} className="mode">
              <span className="mode__name">Quiz</span>
              <span className="mode__desc">{quizCount} pytań ABCD i prawda/fałsz</span>
            </Link>
          </li>
        )}
        <li>
          <span className="mode is-disabled" aria-disabled>
            <span className="mode__name">Fiszki z powtórkami</span>
            <span className="mode__desc">Wkrótce · {counts.flashcard ?? 0} fiszek czeka</span>
          </span>
        </li>
        <li>
          <span className="mode is-disabled" aria-disabled>
            <span className="mode__name">Minigry</span>
            <span className="mode__desc">Wkrótce · pary, luki, kolejność ({gameCount})</span>
          </span>
        </li>
      </ul>
    </main>
  );
}
