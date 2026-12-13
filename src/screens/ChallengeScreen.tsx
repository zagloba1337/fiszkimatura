import { useState, type FormEvent } from 'react';
import { Check, Swords } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { activeSubjects, topicsOf } from '../content';
import type { SubjectId } from '../content/schema';
import { SUBJECT_LIST } from '../content/subjects';
import { BackLink } from '../components/BackLink';
import { SubjectIcon } from '../components/icons';
import { challengePool, COUNTS, decodeChallenge, encodeChallenge, type ChallengeSettings } from '../lib/challenge';

/** Wyzwanie: wpisz kod od znajomego albo ustaw nowe (liczba pytań, przedmioty, dział) i dostań kod. */
export function ChallengeScreen() {
  return (
    <main className="page">
      <BackLink to="/" label="Start" />
      <h1 className="page-title page-title--icon">
        <span className="icon-tile">
          <Swords aria-hidden size={26} strokeWidth={2.25} />
        </span>
        Wyzwanie
      </h1>
      <JoinForm />
      <CreateForm />
    </main>
  );
}

function JoinForm() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const c = decodeChallenge(code);
    if (!c) return setError(true);
    navigate(`/wyzwanie/${c.code}`);
  }

  return (
    <section className="profile-section" aria-labelledby="join-h">
      <h2 id="join-h" className="section-title">Masz kod od znajomego?</h2>
      <form className="code-form" onSubmit={submit} noValidate>
        <input
          className="code-input"
          aria-label="Kod wyzwania"
          placeholder="np. 4K7P-QX2M"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError(false);
          }}
        />
        <button type="submit" className="btn btn--primary" disabled={code.trim().length < 8}>Zagraj</button>
      </form>
      {error && <p className="field__hint field__hint--bad" role="alert">Nie ma takiego kodu. Sprawdź, czy dobrze przepisany.</p>}
    </section>
  );
}

function CreateForm() {
  const navigate = useNavigate();
  const [count, setCount] = useState<ChallengeSettings['count']>(10);
  const [subjects, setSubjects] = useState<SubjectId[]>(() => activeSubjects());
  const [topicId, setTopicId] = useState('');
  const one = subjects.length === 1 ? subjects[0] : null;
  const topics = one ? topicsOf(one).filter((t) => challengePool({ subjects: [one], topicId: t.id }).length > 0) : [];
  const available = challengePool({ subjects, topicId: one && topicId ? topicId : undefined }).length;

  function toggle(id: SubjectId) {
    setSubjects((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    setTopicId('');
  }

  function create() {
    const c = encodeChallenge({ subjects, topicId: one && topicId ? topicId : undefined, count });
    navigate(`/wyzwanie/${c.code}?nowe`);
  }

  return (
    <section className="profile-section" aria-labelledby="create-h">
      <h2 id="create-h" className="section-title">Stwórz wyzwanie</h2>
      <p className="muted">Dostaniesz kod. Znajomy wpisuje go u siebie i gra na tych samych pytaniach ABCD.</p>

      <div className="field">
        <span className="field__label" id="count-l">Ile pytań</span>
        <div className="seg" role="radiogroup" aria-labelledby="count-l">
          {COUNTS.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={count === n} className="seg__btn" onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field__label">Przedmioty</span>
        <ul className="choice-list" aria-label="Przedmioty w wyzwaniu">
          {SUBJECT_LIST.map((s) => {
            const on = subjects.includes(s.id);
            return (
              <li key={s.id}>
                <button type="button" className="choice" aria-pressed={on} onClick={() => toggle(s.id)}>
                  <span className="icon-tile">
                    <SubjectIcon subject={s.id} size={22} />
                  </span>
                  <span className="mode__text">
                    <span className="mode__name">{s.name}</span>
                  </span>
                  <span className="choice__box" aria-hidden>
                    {on && <Check size={18} strokeWidth={3.5} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {one && (
        <div className="field">
          <label htmlFor="topic">Dział</label>
          <select id="topic" className="select" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="">Wszystkie działy</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </div>
      )}

      {subjects.length > 0 && available < count && (
        <p className="field__hint">
          {available === 0 ? 'W tym zakresie nie ma pytań ABCD.' : `W tym zakresie jest ${available} pytań ABCD, więc wyzwanie będzie krótsze.`}
        </p>
      )}
      <button type="button" className="btn btn--primary btn--block" disabled={subjects.length === 0 || available === 0} onClick={create}>
        Stwórz wyzwanie
      </button>
      {subjects.length === 0 && <p className="field__hint">Zaznacz co najmniej jeden przedmiot.</p>}
    </section>
  );
}
