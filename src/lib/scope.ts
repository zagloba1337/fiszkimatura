import { getTopic, type Scope } from '../content';
import { SUBJECT_IDS, type SubjectId } from '../content/schema';
import { SUBJECTS } from '../content/subjects';

/** Zakres w URL-u: "all", "s-<przedmiot>" albo "t-<id działu>". */
export function parseScope(raw: string | undefined): Scope | null {
  if (!raw || raw === 'all') return { kind: 'all' };
  if (raw.startsWith('s-')) {
    const s = raw.slice(2);
    return (SUBJECT_IDS as readonly string[]).includes(s) ? { kind: 'subject', subject: s as SubjectId } : null;
  }
  if (raw.startsWith('t-')) {
    const id = raw.slice(2);
    return getTopic(id) ? { kind: 'topic', topicId: id } : null;
  }
  return null;
}

export function scopeParam(scope: Scope): string {
  return scope.kind === 'all' ? 'all' : scope.kind === 'subject' ? `s-${scope.subject}` : `t-${scope.topicId}`;
}

export function scopeLabel(scope: Scope): string {
  if (scope.kind === 'all') return 'Wszystkie przedmioty';
  if (scope.kind === 'subject') return SUBJECTS[scope.subject].name;
  return getTopic(scope.topicId)?.title ?? '';
}

export function scopeBackLink(scope: Scope): string {
  if (scope.kind === 'all') return '/';
  if (scope.kind === 'subject') return `/s/${scope.subject}`;
  return `/t/${scope.topicId}`;
}
