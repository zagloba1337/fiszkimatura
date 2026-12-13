import { getProgress, setInfoResolver } from '../lib/progress';
import { SUBJECT_IDS, type Item, type SubjectId, type Topic } from './schema';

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

const refById = new Map(ALL_ITEMS.map((r) => [r.item.id, r]));
/** Pozycja po id (np. zapisane); undefined, gdy usunięta z treści. */
export const itemById = (id: string): ItemRef | undefined => refById.get(id);

const infoById = new Map(ALL_ITEMS.flatMap(({ item }) => (item.type !== 'card' && item.info ? [[item.id, item.info] as const] : [])));
setInfoResolver((id) => infoById.get(id));

/** Klucz informacji: dla karty jej id, dla pytania id karty z pola `info` (albo własne id, gdy brak). */
export const infoKey = (item: Item): string => (item.type === 'card' ? item.id : (item.info ?? item.id));

export function getTopic(id: string): Topic | undefined {
  return topicById.get(id);
}

export function topicsOf(subject: SubjectId): Topic[] {
  return TOPICS.filter((t) => t.subject === subject);
}

/**
 * Przedmioty wybrane w profilu. Bez wyboru (albo gdy wybór nie pasuje do żadnego przedmiotu)
 * zwraca wszystkie, żeby aplikacja nigdy nie była pusta.
 */
export function activeSubjects(ids = getProgress().subjects?.ids): SubjectId[] {
  const chosen = SUBJECT_IDS.filter((s) => ids?.includes(s));
  return chosen.length ? chosen : [...SUBJECT_IDS];
}

/** Zakres treści: wszystko (z wybranych przedmiotów), jeden przedmiot albo jeden dział. */
export type Scope = { kind: 'all' } | { kind: 'subject'; subject: SubjectId } | { kind: 'topic'; topicId: string };

export function itemsIn(scope: Scope): ItemRef[] {
  switch (scope.kind) {
    case 'all': {
      const active = activeSubjects();
      return active.length === SUBJECT_IDS.length ? ALL_ITEMS : ALL_ITEMS.filter((r) => active.includes(r.topic.subject));
    }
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
