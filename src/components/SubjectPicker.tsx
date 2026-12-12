import { Check } from 'lucide-react';
import { activeSubjects } from '../content';
import { SUBJECT_LIST } from '../content/subjects';
import { setSubjects, useProgress } from '../lib/progress';
import { SubjectIcon } from './icons';

/**
 * Wybór przedmiotów w profilu. Feed, powtórki i sprint „ze wszystkiego” biorą tylko zaznaczone,
 * a ekran startowy pokazuje tylko ich kafelki. Co najmniej jeden zostaje zawsze zaznaczony.
 */
export function SubjectPicker() {
  const progress = useProgress();
  const active = activeSubjects(progress.subjects?.ids);

  function toggle(id: (typeof active)[number]) {
    const on = active.includes(id);
    if (on && active.length === 1) return;
    setSubjects(on ? active.filter((s) => s !== id) : [...active, id]);
  }

  return (
    <ul className="choice-list" aria-label="Przedmioty, których się uczysz">
      {SUBJECT_LIST.map((s) => {
        const on = active.includes(s.id);
        const last = on && active.length === 1;
        return (
          <li key={s.id}>
            <button
              type="button"
              className="choice"
              aria-pressed={on}
              aria-disabled={last || undefined}
              title={last ? 'Zostaw co najmniej jeden przedmiot' : undefined}
              onClick={() => toggle(s.id)}
            >
              <span className="icon-tile">
                <SubjectIcon subject={s.id} size={22} />
              </span>
              <span className="mode__text">
                <span className="mode__name">{s.name}</span>
                <span className="mode__desc">poziom {s.level}</span>
              </span>
              <span className="choice__box" aria-hidden>
                {on && <Check size={18} strokeWidth={3.5} />}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
