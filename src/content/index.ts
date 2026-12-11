import type { Item, SubjectId, Topic } from './schema';

/**
 * Ładuje wszystkie działy z content/**\/*.yaml. Plugin w vite.config.ts już je zwalidował
 * schematem i uzupełnił wartości domyślne, więc tu tylko składamy listę.
 * Na razie eager: przy kilku tysiącach pozycji przejdziemy na ładowanie per przedmiot.
 */
const modules = import.meta.glob<{ default: Topic }>('/content/**/*.yaml', { eager: true });

function loadTopics(): Topic[] {
  return Object.values(modules)
    .map((m) => m.default)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'pl'));
}

export const TOPICS: Topic[] = loadTopics();

const topicById = new Map(TOPICS.map((t) => [t.id, t]));

export interface ItemRef {
  item: Item;
  topic: Topic;
}

const ALL_ITEMS: ItemRef[] = TOPICS.flatMap((topic) => topic.items.map((item) => ({ item, topic })));

export function getTopic(id: string): Topic | undefined {
  return topicById.get(id);
}

export function topicsOf(subject: SubjectId): Topic[] {
  return TOPICS.filter((t) => t.subject === subject);
}

/** Zakres treści: wszystko, jeden przedmiot albo jeden dział. */
export type Scope = { kind: 'all' } | { kind: 'subject'; subject: SubjectId } | { kind: 'topic'; topicId: string };

export function itemsIn(scope: Scope): ItemRef[] {
  switch (scope.kind) {
    case 'all':
      return ALL_ITEMS;
    case 'subject':
      return ALL_ITEMS.filter((r) => r.topic.subject === scope.subject);
    case 'topic':
      return ALL_ITEMS.filter((r) => r.topic.id === scope.topicId);
  }
}

export function countByType(items: ItemRef[]): Partial<Record<Item['type'], number>> {
  const counts: Partial<Record<Item['type'], number>> = {};
  for (const { item } of items) counts[item.type] = (counts[item.type] ?? 0) + 1;
  return counts;
}
