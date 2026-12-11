import type { CSSProperties } from 'react';
import type { SubjectId } from '../content/schema';
import { SUBJECTS } from '../content/subjects';

export const subjectStyle = (id: SubjectId) => ({ '--subj': `var(${SUBJECTS[id].colorVar})` }) as CSSProperties;

export function SubjectChip({ subject, label }: { subject: SubjectId; label?: string }) {
  return (
    <span className="chip" style={subjectStyle(subject)}>
      <span className="chip__dot" aria-hidden />
      {label ?? SUBJECTS[subject].name}
    </span>
  );
}
