import { useParams } from 'react-router-dom';
import { getTopic } from '../content';
import { SUBJECTS } from '../content/subjects';
import { subjectStyle } from '../components/SubjectChip';
import { BackLink } from '../components/BackLink';
import { ModeList } from '../components/ModeList';
import { NotFound } from './NotFound';

export function TopicScreen() {
  const { topicId } = useParams();
  const topic = topicId ? getTopic(topicId) : undefined;
  if (!topic) return <NotFound />;

  return (
    <main className="page" style={subjectStyle(topic.subject)}>
      <BackLink to={`/s/${topic.subject}`} label={SUBJECTS[topic.subject].name} />
      <h1 className="page-title subj-accent">{topic.title}</h1>
      {topic.cke && <p className="muted">Wymagania CKE: {topic.cke}</p>}
      <ModeList scope={{ kind: 'topic', topicId: topic.id }} />
    </main>
  );
}
