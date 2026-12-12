import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef, type Scope } from '../content';
import { FEED_TYPES, ItemView } from '../components/ItemView';
import { markSeen, useProgress } from '../lib/progress';
import { buildQueue } from '../lib/queue';
import { parseScope, scopeBackLink, scopeLabel } from '../lib/scope';
import { NotFound } from './NotFound';

const CHUNK = 12;

export function FeedScreen() {
  const { scope: raw } = useParams();
  const scope = useMemo(() => parseScope(raw), [raw]);
  if (!scope) return <NotFound />;
  // key: zmiana zakresu = świeży feed (nowa kolejka, przewinięcie na górę)
  return <Feed key={raw} scope={scope} />;
}

function Feed({ scope }: { scope: Scope }) {
  const progress = useProgress();
  const pool = useMemo(() => itemsIn(scope).filter((r) => FEED_TYPES.has(r.item.type)), [scope]);

  // Kolejkę liczymy raz na wejście — odpowiedzi w trakcie nie mieszają już przewiniętych kart.
  const [queue, setQueue] = useState<ItemRef[]>(() => buildQueue(pool, progress));
  const [rendered, setRendered] = useState(CHUNK);
  const [active, setActive] = useState(0);
  const [score, setScore] = useState({ ok: 0, all: 0 });
  const container = useRef<HTMLDivElement>(null);
  const seenCards = useRef(new Set<string>());

  // Który slajd jest na ekranie?
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll('[data-index]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [rendered, queue]);

  // Karta z teorią liczy się jako „zobaczona”, gdy była na ekranie.
  useEffect(() => {
    const entry = queue[active];
    if (entry?.item.type === 'card' && !seenCards.current.has(entry.item.id)) {
      seenCards.current.add(entry.item.id);
      markSeen(entry.item.id);
    }
    // Dociągaj kolejne slajdy; po końcu kolejki zaczynamy nową rundę (feed bez końca).
    if (active >= rendered - 4) {
      if (rendered + CHUNK > queue.length && pool.length > 0) {
        setQueue((q) => [...q, ...buildQueue(pool, progress)]);
      }
      setRendered((n) => n + CHUNK);
    }
  }, [active, queue, rendered, pool, progress]);

  return (
    <div className="feed-shell">
      <div className="feed-bar">
        <Link to={scopeBackLink(scope)} className="icon-btn" aria-label="Zamknij feed">
          <X aria-hidden strokeWidth={2.5} />
        </Link>
        <span className="feed-bar__title">{scopeLabel(scope)}</span>
        <span className="feed-bar__score" aria-label="Wynik w tej sesji">
          {score.ok}/{score.all}
        </span>
      </div>
      {pool.length === 0 ? (
        <div className="feed-empty">
          <p className="muted">Tu jeszcze nic nie ma.</p>
        </div>
      ) : (
        <div className="feed" ref={container} tabIndex={0} aria-label="Feed z teorią — przewijaj w dół">
          {queue.slice(0, Math.min(rendered, queue.length)).map((entry, i) => (
            <section key={`${entry.item.id}-${i}`} className="slide" data-index={i}>
              <ItemView
                entry={entry}
                onAnswered={(ok) => setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), all: s.all + 1 }))}
              />
              {i === 0 && <p className="scroll-hint" aria-hidden>przewiń w dół <ChevronDown size={18} strokeWidth={2.5} /></p>}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
