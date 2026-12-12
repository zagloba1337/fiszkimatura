import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { SUBJECT_IDS } from '../src/content/schema';

/**
 * Każda pozycja musi wskazywać (pole `cke`) konkretny punkt wymagań egzaminacyjnych,
 * a lista punktów jest przepisana ze źródła (podstawa programowa / informator CKE)
 * w requirements/<przedmiot>*.yaml. Dzięki temu „czy to jest na maturze” da się sprawdzić
 * dla każdej pozycji osobno, a nie na słowo.
 */
const ROOT = join(__dirname, '..');
const REQ_DIR = join(ROOT, 'requirements');
const CONTENT_DIR = join(ROOT, 'content');

const reqFile = z.object({
  subject: z.enum(SUBJECT_IDS),
  source: z.string().min(10),
  requirements: z
    .array(z.object({ id: z.string().regex(/^[A-Za-z0-9.()\-]+$/), text: z.string().min(3) }))
    .min(1),
});

/** Długi myślnik (—) jest zakazany; półpauza (–) tylko między liczbami, np. „3–20”. */
function dashProblems(text: string): string | null {
  if (text.includes('—')) return 'długi myślnik —';
  const stripped = text.replace(/(?<=[0-9IVXL])\s?–\s?(?=[0-9IVXL])/g, '');
  if (stripped.includes('–')) return 'półpauza – poza zakresem liczb';
  return null;
}

function strings(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === 'object') return Object.values(v).flatMap(strings);
  return [];
}

describe.each(SUBJECT_IDS.map((s) => [s]))('%s: wymagania i styl', (subject) => {
  const reqPaths = existsSync(REQ_DIR) ? readdirSync(REQ_DIR).filter((f) => f.startsWith(subject) && f.endsWith('.yaml')) : [];
  const ids = new Map<string, string>();

  it('ma listę wymagań ze źródłem i unikalnymi numerami', () => {
    expect(reqPaths.length, `brak requirements/${subject}*.yaml`).toBeGreaterThan(0);
    for (const f of reqPaths) {
      const data = reqFile.parse(parse(readFileSync(join(REQ_DIR, f), 'utf8')));
      expect(data.subject).toBe(subject);
      for (const r of data.requirements) {
        expect(ids.has(r.id), `powtórzony punkt ${r.id} (${f} i ${ids.get(r.id)})`).toBe(false);
        ids.set(r.id, f);
      }
    }
  });

  it('każda pozycja wskazuje istniejący punkt wymagań i nie ma długich myślników', () => {
    const problems: string[] = [];
    for (const file of readdirSync(join(CONTENT_DIR, subject))) {
      const topic = parse(readFileSync(join(CONTENT_DIR, subject, file), 'utf8'));
      for (const s of strings({ title: topic.title })) {
        const d = dashProblems(s);
        if (d) problems.push(`${file} (tytuł działu): ${d}`);
      }
      for (const item of topic.items ?? []) {
        if (!item.cke) problems.push(`${item.id}: brak pola cke`);
        else if (!ids.has(String(item.cke))) problems.push(`${item.id}: nieznany punkt wymagań „${item.cke}”`);
        const { cke: _c, id: _i, ...rest } = item;
        for (const s of strings(rest)) {
          const d = dashProblems(s);
          if (d) {
            problems.push(`${item.id}: ${d}`);
            break;
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('każde pytanie wskazuje swoją informację (kartę), a każda karta ma pytania', () => {
    const cards = new Set<string>();
    const items: { id: string; type: string; info?: string }[] = [];
    for (const file of readdirSync(join(CONTENT_DIR, subject))) {
      for (const item of parse(readFileSync(join(CONTENT_DIR, subject, file), 'utf8')).items ?? []) {
        items.push(item);
        if (item.type === 'card') cards.add(item.id);
      }
    }
    const problems: string[] = [];
    const asked = new Set<string>();
    for (const it of items) {
      if (it.type === 'card') {
        if (it.info) problems.push(`${it.id}: karta nie ma pola info`);
        continue;
      }
      if (!it.info) problems.push(`${it.id}: brak pola info`);
      else if (!cards.has(it.info)) problems.push(`${it.id}: info „${it.info}” nie jest kartą tego przedmiotu`);
      else asked.add(it.info);
    }
    for (const c of cards) if (!asked.has(c)) problems.push(`${c}: do tej karty nie ma żadnego pytania`);
    expect(problems).toEqual([]);
  });
});
