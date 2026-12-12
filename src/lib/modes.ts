import type { ItemRef, Scope } from '../content';
import type { ItemType } from '../content/schema';
import { scopeParam } from './scope';

/** Tryby nauki dostępne dla zakresu (wszystko / przedmiot / dział). */
export type SessionMode = 'quiz' | 'luki' | 'pary' | 'kolejnosc';

export const SESSION_MODES: Record<SessionMode, { title: string; desc: string; types: ItemType[]; length: number }> = {
  quiz: { title: 'Quiz', desc: 'Wszystkie rodzaje pytań — najpierw to, czego nie umiesz', types: ['mcq', 'tf', 'cloze', 'pairs', 'order'], length: 10 },
  luki: { title: 'Luki', desc: 'Wpisz brakujące słowo', types: ['cloze'], length: 8 },
  pary: { title: 'Pary', desc: 'Dopasuj pojęcia do siebie', types: ['pairs'], length: 5 },
  kolejnosc: { title: 'Kolejność', desc: 'Ułóż elementy po kolei', types: ['order'], length: 5 },
};

export const isSessionMode = (m: string | undefined): m is SessionMode => !!m && m in SESSION_MODES;

export function countTypes(items: ItemRef[], types: ItemType[]): number {
  return items.filter((r) => types.includes(r.item.type)).length;
}

export const sessionLink = (mode: SessionMode, scope: Scope) => `/play/${mode}/${scopeParam(scope)}`;
