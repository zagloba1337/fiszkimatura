import { z } from 'zod';

/**
 * Schemat bazy treści. Jeden plik YAML w content/<przedmiot>/ = jeden dział.
 * Każda pozycja (item) ma stabilne `id` — od niego zależy zapisany postęp,
 * więc raz nadanego id nie zmieniamy.
 */

// nowe przedmioty tylko na końcu: kolejność jest zapisana w kodach wyzwań (maska bitowa)
export const SUBJECT_IDS = ['fizyka', 'matematyka', 'polski', 'angielski', 'geografia', 'biologia', 'chemia', 'historia', 'wos'] as const;
export const subjectIdSchema = z.enum(SUBJECT_IDS);
export type SubjectId = z.infer<typeof subjectIdSchema>;

const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'id: małe litery, cyfry i myślniki (np. fiz-dyn-001)');

const text = z.string().trim().min(1);

const base = {
  id: idSchema,
  /** 1 = podstawy, 2 = standard maturalny, 3 = trudniejsze niuanse */
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  /** Odnośnik do wymagania egzaminacyjnego CKE, np. "I.4" albo "XII.1.2". */
  cke: z.string().trim().optional(),
  /** draft = wygenerowane, czeka na sprawdzenie; verified = zatwierdzone przez człowieka */
  status: z.enum(['draft', 'verified']).default('draft'),
  tags: z.array(z.string()).default([]),
  /**
   * Id karty (type: card) z „informacją”, którą sprawdza to pytanie. Niewidoczne dla użytkownika:
   * algorytm na tej podstawie ocenia, które informacje już umiesz, a które trzeba powtórzyć.
   */
  info: idSchema.optional(),
};

/** Krótka karta z teorią — „ekran” w feedzie. */
export const cardSchema = z.object({
  ...base,
  type: z.literal('card'),
  title: text,
  body: text,
});

/** Pytanie jednokrotnego wyboru. `answer` = indeks poprawnej odpowiedzi (od 0). */
export const mcqSchema = z
  .object({
    ...base,
    type: z.literal('mcq'),
    question: text,
    options: z.array(text).min(2).max(6),
    answer: z.number().int().min(0),
    explanation: text,
  })
  .refine((q) => q.answer < q.options.length, {
    message: 'answer wskazuje poza listę options',
    path: ['answer'],
  })
  .refine((q) => new Set(q.options).size === q.options.length, {
    message: 'options się powtarzają',
    path: ['options'],
  });

/** Prawda / fałsz. */
export const tfSchema = z.object({
  ...base,
  type: z.literal('tf'),
  statement: text,
  answer: z.boolean(),
  explanation: text,
});

/** Fiszka: przód / tył. */
export const flashcardSchema = z.object({
  ...base,
  type: z.literal('flashcard'),
  front: text,
  back: text,
});

/** Uzupełnianie luk: luki zapisujemy jako [[odpowiedź]] albo [[odp|wariant2]]. */
export const clozeSchema = z
  .object({
    ...base,
    type: z.literal('cloze'),
    text: text,
    explanation: z.string().trim().optional(),
  })
  .refine((c) => /\[\[[^\]]+\]\]/.test(c.text), {
    message: 'cloze musi mieć co najmniej jedną lukę [[...]]',
    path: ['text'],
  });

/** Dopasowywanie par (np. pojęcie ↔ definicja). */
export const pairsSchema = z.object({
  ...base,
  type: z.literal('pairs'),
  prompt: text,
  pairs: z
    .array(z.tuple([text, text]))
    .min(3)
    .max(8)
    // Gra dopasowuje po pozycji — powtórzony tekst w kolumnie dałby „błąd” za poprawny wybór.
    .refine((p) => new Set(p.map((x) => x[0])).size === p.length, 'powtórzony tekst w lewej kolumnie par')
    .refine((p) => new Set(p.map((x) => x[1])).size === p.length, 'powtórzony tekst w prawej kolumnie par'),
});

/** Układanie w poprawnej kolejności — `items` podajemy w kolejności poprawnej. */
export const orderSchema = z.object({
  ...base,
  type: z.literal('order'),
  prompt: text,
  items: z.array(text).min(3).max(8),
  explanation: z.string().trim().optional(),
});

export const itemSchema = z.discriminatedUnion('type', [
  cardSchema,
  mcqSchema,
  tfSchema,
  flashcardSchema,
  clozeSchema,
  pairsSchema,
  orderSchema,
]);

export const topicSchema = z.object({
  id: idSchema,
  subject: subjectIdSchema,
  title: text,
  /** Dział wymagań CKE, którego dotyczy plik, np. "II. Mechanika". */
  cke: z.string().trim().optional(),
  order: z.number().int().default(100),
  items: z.array(itemSchema).min(1),
});

export type Item = z.infer<typeof itemSchema>;
export type ItemType = Item['type'];
export type Topic = z.infer<typeof topicSchema>;
export type TopicInput = z.input<typeof topicSchema>;
