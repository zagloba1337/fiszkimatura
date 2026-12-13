import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { Link } from 'react-router-dom';
import { itemById } from '../content';
import { BackLink } from '../components/BackLink';
import { ItemView } from '../components/ItemView';
import { getProgress, savedIds } from '../lib/progress';

/** Zapisane pozycje, od ostatnio zapisanej. Odznaczona zostaje na ekranie do wyjścia (można się rozmyślić). */
export function SavedScreen() {
  const [ids] = useState(() => savedIds(getProgress()));
  const entries = ids.map(itemById).filter((r) => r !== undefined);

  return (
    <main className="page">
      <BackLink to="/" label="Start" />
      <h1 className="page-title">Zapisane</h1>
      {entries.length === 0 ? (
        <div className="saved-empty">
          <p className="muted">
            Nic tu jeszcze nie ma. Dotknij <Bookmark aria-label="ikony zakładki" size={16} strokeWidth={2.5} /> przy karcie albo pytaniu, a trafi tutaj.
          </p>
          <Link to="/feed/all" className="btn btn--primary">Przewijaj</Link>
        </div>
      ) : (
        <ul className="saved-list">
          {entries.map((entry) => (
            <li key={entry.item.id}>
              <ItemView entry={entry} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
