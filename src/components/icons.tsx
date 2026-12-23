import { Atom, BookOpen, Dna, FlaskConical, Globe, Landmark, Languages, Scale, Sigma, type LucideProps } from 'lucide-react';
import type { SubjectId } from '../content/schema';

/** Ikony przedmiotów (lucide) — rozpoznawanie przedmiotu bez kolorów i emotek. */
const SUBJECT_ICONS = { fizyka: Atom, matematyka: Sigma, polski: BookOpen, angielski: Languages, geografia: Globe, biologia: Dna, chemia: FlaskConical, historia: Landmark, wos: Scale } as const;

export function SubjectIcon({ subject, ...props }: { subject: SubjectId } & LucideProps) {
  const Icon = SUBJECT_ICONS[subject];
  return <Icon aria-hidden strokeWidth={2.25} {...props} />;
}
