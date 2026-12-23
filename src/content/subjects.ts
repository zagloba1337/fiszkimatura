import type { SubjectId } from './schema';

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  level: 'podstawowy' | 'rozszerzony';
  /** Kolor przedmiotu (akcent na kartach) — zdefiniowany w tokens.css. */
  colorVar: string;
  symbol: string;
}

export const SUBJECTS: Record<SubjectId, SubjectMeta> = {
  fizyka: { id: 'fizyka', name: 'Fizyka', level: 'rozszerzony', colorVar: '--subj-fizyka', symbol: 'F' },
  matematyka: { id: 'matematyka', name: 'Matematyka', level: 'rozszerzony', colorVar: '--subj-matematyka', symbol: 'M' },
  polski: { id: 'polski', name: 'Język polski', level: 'podstawowy', colorVar: '--subj-polski', symbol: 'P' },
  angielski: { id: 'angielski', name: 'Język angielski', level: 'rozszerzony', colorVar: '--subj-angielski', symbol: 'A' },
  geografia: { id: 'geografia', name: 'Geografia', level: 'rozszerzony', colorVar: '--subj-geografia', symbol: 'G' },
  biologia: { id: 'biologia', name: 'Biologia', level: 'rozszerzony', colorVar: '--subj-biologia', symbol: 'B' },
  chemia: { id: 'chemia', name: 'Chemia', level: 'rozszerzony', colorVar: '--subj-chemia', symbol: 'C' },
  historia: { id: 'historia', name: 'Historia', level: 'rozszerzony', colorVar: '--subj-historia', symbol: 'H' },
  wos: { id: 'wos', name: 'WOS', level: 'rozszerzony', colorVar: '--subj-wos', symbol: 'W' },
};

export const SUBJECT_LIST = Object.values(SUBJECTS);
