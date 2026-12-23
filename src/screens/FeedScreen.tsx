import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { itemsIn, type ItemRef, type Scope } from '../content';
import { FEED_TYPES, ItemView } from '../components/ItemView';
import { advance, getProgress, markSeen } from '../lib/progress';
import { buildQueue, withFollowUps, type Reminder } from '../lib/queue';
import { parseScope, scopeBackLink, scopeLabel } from '../lib/scope';
import { NotFound } from './NotFound';

const CHUNK = 12;
/** Ile ostatnich slajdów nie powtarzamy przy dobieraniu kolejnej porcji. */
const RECENT = 100;

export function FeedScreen() {
  const { scope: raw } = useParams();
  const scope = useMemo(() => parseScope(raw), [raw]);
  if (!scope) return <NotFound />;
  // key: zmiana zakresu = świeży feed (nowa kolejka, przewinięcie na górę)
  return <Feed key={raw} scope={scope} />;
}

function Feed({ scope }: { scope: Scope }) {
  const pool = useMemo(() => itemsIn(scope).filter((r) => FEED_TYPES.has(r.item.type)), [scope]);

  // Kolejka rośnie małymi porcjami liczonymi na bieżąco, więc pomyłki sprzed ok. 100 przewinięć
  // wskakują z powrotem, a już przewinięte slajdy nie zmieniają miejsca.
  // Kolejka razem z pytaniami przypominającymi, których miejsce jest jeszcze za jej końcem.
  const [state, setState] = useState<{ queue: ItemRef[]; pending: Reminder[] }>(() => {
    const p = getProgress();
    return withFollowUps([], buildQueue(pool, p, { limit: CHUNK * 2 }), pool, p, []);
  });
  const queue = state.queue;
  const [active, setActive] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const counted = useRef(new Set<number>());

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
  }, [queue]);

  useEffect(() => {
    // Każdy nowy slajd na ekranie to jedno przewinięcie; karta z teorią liczy się przy tym jako obejrzana.
    const entry = queue[active];
    if (entry && !counted.current.has(active)) {
      counted.current.add(active);
      if (entry.item.type === 'card') markSeen(entry.item.id);
      else advance();
    }
    // Dociągamy kolejną porcję. Nie bierzemy tego, co już czeka w kolejce ani było na ekranie
    // w ostatnich RECENT slajdach (mały zakres: przynajmniej tego, co czeka).
    if (active >= queue.length - 4) {
      const pending = queue.slice(active + 1).map((r) => r.item.id);
      const recent = queue.slice(Math.max(0, active - RECENT), active + 1).map((r) => r.item.id);
      const waiting = state.pending.map((x) => x.ref.item.id);
      const p = getProgress();
      let more = buildQueue(pool, p, { exclude: new Set([...pending, ...recent, ...waiting]), limit: CHUNK });
      if (more.length === 0) more = buildQueue(pool, p, { exclude: new Set([...pending, ...waiting, queue[active]?.item.id ?? '']), limit: CHUNK });
      // po każdej karcie od razu pytanie do niej, a 15–25 slajdów dalej pytanie przypominające
      const r = withFollowUps(queue, more, pool, p, state.pending, new Set([...pending, ...recent]));
      // nic nowego do dobrania: zaległe przypomnienia idą od razu, żeby nie przepadły
      if (r.queue.length === queue.length && r.pending.length > 0) {
        r.queue.push(...r.pending.map((x) => x.ref));
        r.pending = [];
      }
      if (r.queue.length > queue.length) setState(r);
    }
  }, [active, queue, state.pending, pool]);

  return (
    <div className="feed-shell">
      <div className="feed-bar">
        <Link to={scopeBackLink(scope)} className="icon-btn" aria-label="Zamknij feed">
          <X aria-hidden strokeWidth={2.5} />
        </Link>
        <span className="feed-bar__title">{scopeLabel(scope)}</span>
        <span className="feed-bar__score" aria-hidden />
      </div>
      {queue.length === 0 ? (
        <div className="feed-empty">
          <p className="muted">Tu jeszcze nic nie ma.</p>
          <Link to={scopeBackLink(scope)} className="btn btn--primary">Wróć</Link>
        </div>
      ) : (
        <div className="feed" ref={container} tabIndex={0} aria-label="Feed z teorią, przewijaj w dół">
          {queue.map((entry, i) => (
            <section key={`${entry.item.id}-${i}`} className="slide" data-index={i} data-item={entry.item.id}>
              <ItemView entry={entry} />
              {i === 0 && <p className="scroll-hint" aria-hidden>przewiń w dół <ChevronDown size={18} strokeWidth={2.5} /></p>}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

