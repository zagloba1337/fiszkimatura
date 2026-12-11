import type { ItemRef } from '../content';
import type { ItemStat } from './progress';
import { shuffle } from './random';

/**
 * Kolejka feedu: najpierw rzeczy, z którymi masz problem, potem nowe, na końcu opanowane.
 * Wewnątrz grup losowo. Karta z teorią danego działu trafia przed jego pytania, jeśli
 * jeszcze jej nie widziałeś — żeby nie dostać pytania o coś, czego nikt nie pokazał.
 */
export function buildQueue(items: ItemRef[], stats: Record<string, ItemStat | undefined>): ItemRef[] {
  const weak: ItemRef[] = [];
  const fresh: ItemRef[] = [];
  const known: ItemRef[] = [];
  for (const r of items) {
    const s = stats[r.item.id];
    if (!s || s.seen === 0) fresh.push(r);
    else if (s.wrong > s.correct) weak.push(r);
    else known.push(r);
  }
  const ordered = [...shuffle(weak), ...cardsFirst(shuffle(fresh)), ...shuffle(known)];
  return ordered;
}

function cardsFirst(fresh: ItemRef[]): ItemRef[] {
  const out: ItemRef[] = [];
  const cardsByTopic = new Map<string, ItemRef[]>();
  for (const r of fresh) {
    if (r.item.type === 'card') {
      const list = cardsByTopic.get(r.topic.id) ?? [];
      list.push(r);
      cardsByTopic.set(r.topic.id, list);
    }
  }
  for (const r of fresh) {
    if (r.item.type === 'card') {
      if (out.includes(r)) continue;
      out.push(r);
      continue;
    }
    // Przed pierwszym pytaniem z działu wstaw jedną jeszcze niepokazaną kartę z tego działu.
    const pending = cardsByTopic.get(r.topic.id);
    const next = pending?.find((c) => !out.includes(c));
    if (next) out.push(next);
    out.push(r);
  }
  return out;
}
