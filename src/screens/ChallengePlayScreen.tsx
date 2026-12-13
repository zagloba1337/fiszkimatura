import { useMemo, useState } from 'react';
import { Copy, Share2, X } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getTopic } from '../content';
import { SUBJECTS } from '../content/subjects';
import { ItemView } from '../components/ItemView';
import { challengeQuestions, decodeChallenge, formatCode, type Challenge } from '../lib/challenge';
import { advance } from '../lib/progress';
import { NotFound } from './NotFound';

/** Rozgrywka wyzwania. Twórca najpierw widzi kod (?nowe), osoba z kodem zaczyna od razu. */
export function ChallengePlayScreen() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const challenge = useMemo(() => decodeChallenge(code), [code]);
  if (!challenge) return <NotFound />;
  return <Play key={challenge.code} challenge={challenge} lobby={params.has('nowe')} />;
}

export function describe(c: Challenge): string {
  if (c.topicId) return `${SUBJECTS[c.subjects[0]].name}: ${getTopic(c.topicId)?.title ?? ''}`;
  return c.subjects.map((s) => SUBJECTS[s].name).join(', ');
}

const mmss = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function CodeBox({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const text = formatCode(code);
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
  return (
    <div className="code-box">
      <span className="code-box__code" aria-label={`Kod wyzwania: ${text}`}>{text}</span>
      <div className="actions actions--center">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined)}
        >
          <Copy aria-hidden size={18} strokeWidth={2.5} /> {copied ? 'Skopiowano' : 'Kopiuj'}
        </button>
        {canShare && (
          <button type="button" className="btn btn--ghost" onClick={() => navigator.share({ text: `Wyzwanie w Fiszkimaturze, kod: ${text}` }).catch(() => undefined)}>
            <Share2 aria-hidden size={18} strokeWidth={2.5} /> Wyślij
          </button>
        )}
      </div>
    </div>
  );
}

function Play({ challenge, lobby }: { challenge: Challenge; lobby: boolean }) {
  const questions = useMemo(() => challengeQuestions(challenge), [challenge]);
  const [started, setStarted] = useState(!lobby);
  const [startAt, setStartAt] = useState(() => (lobby ? 0 : Date.now()));
  const [endAt, setEndAt] = useState(0);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const n = questions.length;

  if (n === 0) {
    return (
      <main className="page center">
        <h1 className="page-title">Brak pytań</h1>
        <p className="muted">W tej wersji aplikacji ten zakres nie ma pytań ABCD.</p>
        <Link to="/wyzwanie" className="btn btn--ghost">Wróć</Link>
      </main>
    );
  }

  if (!started) {
    return (
      <main className="page center challenge-lobby">
        <p className="eyebrow">Wyzwanie · {n} pytań · {describe(challenge)}</p>
        <h1 className="page-title">Twój kod</h1>
        <CodeBox code={challenge.code} />
        <p className="muted">Znajomy wpisuje ten kod w „Wyzwanie” i od razu gra na tych samych pytaniach. Potem porównajcie wynik i czas.</p>
        <button
          type="button"
          className="btn btn--primary btn--lg btn--block"
          onClick={() => {
            setStarted(true);
            setStartAt(Date.now());
          }}
        >
          Zaczynam
        </button>
      </main>
    );
  }

  if (index >= n) {
    const ok = results.filter(Boolean).length;
    return (
      <main className="page center quiz-end">
        <p className="eyebrow">Wyzwanie · {describe(challenge)}</p>
        <h1 className="page-title">{ok}/{n}</h1>
        <p className="muted">Czas: {mmss(endAt - startAt)}. Porównaj ze znajomym: wygrywa więcej punktów, przy remisie krótszy czas.</p>
        <ol className="result-dots" aria-label="Twoje odpowiedzi">
          {results.map((r, i) => (
            <li key={i} className={r ? 'is-correct' : 'is-wrong'} aria-label={`Pytanie ${i + 1}: ${r ? 'dobrze' : 'źle'}`} />
          ))}
        </ol>
        <CodeBox code={challenge.code} />
        <div className="actions actions--center">
          <Link to="/wyzwanie" className="btn btn--primary">Nowe wyzwanie</Link>
          <Link to="/" className="btn btn--ghost">Start</Link>
        </div>
      </main>
    );
  }

  const answered = results.length > index;
  const q = questions[index];
  return (
    <main className="page quiz">
      <div className="quiz-top">
        <Link to="/wyzwanie" className="icon-btn" aria-label="Przerwij wyzwanie"><X aria-hidden strokeWidth={2.5} /></Link>
        <div className="quiz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={index}>
          <span style={{ width: `${(index / n) * 100}%` }} />
        </div>
        <span className="quiz-top__code">{formatCode(challenge.code)}</span>
      </div>
      <ItemView
        key={index}
        entry={q.entry}
        optionOrder={q.order}
        hideSave
        onAnswered={(ok) => {
          advance();
          setResults((r) => [...r, ok]);
          if (index + 1 === n) setEndAt(Date.now());
        }}
      />
      <div className="quiz-next">
        <button type="button" className="btn btn--primary btn--block" disabled={!answered} onClick={() => setIndex((i) => i + 1)}>
          {index + 1 === n ? 'Wynik' : 'Dalej'}
        </button>
      </div>
    </main>
  );
}
