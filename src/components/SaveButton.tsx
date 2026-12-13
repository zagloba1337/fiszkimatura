import { Bookmark } from 'lucide-react';
import { toggleSaved, useProgress } from '../lib/progress';

/** „Zapisz” przy pozycji: trafia na listę Zapisane (ekran startowy). */
export function SaveButton({ id }: { id: string }) {
  const on = !!useProgress().saved?.[id]?.on;
  return (
    <button
      type="button"
      className={`icon-btn save-btn ${on ? 'is-on' : ''}`}
      aria-pressed={on}
      aria-label={on ? 'Usuń z zapisanych' : 'Zapisz'}
      title={on ? 'Usuń z zapisanych' : 'Zapisz'}
      onClick={() => toggleSaved(id)}
    >
      <Bookmark aria-hidden size={22} strokeWidth={2.5} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
