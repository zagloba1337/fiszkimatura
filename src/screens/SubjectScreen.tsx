import { ChevronDown } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { SubjectIcon } from '../components/icons';
import { itemsIn, topicsOf } from '../content';
import { SUBJECT_IDS, type SubjectId } from '../content/schema';
import { SUBJECTS } from '../content/subjects';
import { subjectStyle } from '../components/SubjectChip';
import { BackLink } from '../components/BackLink';
import { ModeList } from '../components/ModeList';
import { useProgress } from '../lib/progress';
import { NotFound } from './NotFound';

export function SubjectScreen() {
  const { subject } = useParams();
  const progress = useProgress();
  if (!subject || !(SUBJECT_IDS as readonly string[]).includes(subject)) return <NotFound />;
  const s = SUBJECTS[subject as SubjectId];
  const topics = topicsOf(s.id);

  return (
    <main className="page" style={subjectStyle(s.id)}>
      <BackLink to="/" label="Start" />
      <h1 className="page-title page-title--icon">
        <span className="icon-tile">
          <SubjectIcon subject={s.id} size={26} />
        </span>
        {s.name}
      </h1>
      <p className="muted">Poziom {s.level}</p>
      <div className="actions">
        <Link to={`/feed/s-${s.id}`} className="btn btn--primary">
          Przewijaj cały przedmiot
        </Link>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => document.getElementById('caly-przedmiot')?.scrollIntoView({ behavior: 'smooth' })}
        >
          Powtórki, sprint, quizy <ChevronDown aria-hidden size={18} strokeWidth={2.5} />
        </button>
      </div>

      <h2 className="section-title">Działy</h2>
      {topics.length === 0 ? (
        <p className="muted">Na razie pusto — treści są w drodze.</p>
      ) : (
        <ul className="topic-list">
          {topics.map((t) => {
            const items = itemsIn({ kind: 'topic', topicId: t.id });
            const seen = items.filter(({ item }) => progress.items[item.id]?.seen).length;
            return (
              <li key={t.id}>
                <Link to={`/t/${t.id}`} className="topic-row">
                  <span className="topic-row__title">{t.title}</span>
                  <span className="topic-row__meta">
                    {seen}/{items.length}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <h2 id="caly-przedmiot" className="section-title">Cały przedmiot</h2>
      <ModeList scope={{ kind: 'subject', subject: s.id }} />
    </main>
  );
}
