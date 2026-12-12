import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import katex from 'katex';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

const CONTENT_DIR = join(__dirname, '..', 'content');
const MATH_RE = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

/** Wszystkie napisy z pozycji (rekurencyjnie: pola, listy opcji, pary). */
function strings(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === 'object') return Object.values(v).flatMap(strings);
  return [];
}

describe('wzory KaTeX w całej bazie', () => {
  for (const subject of readdirSync(CONTENT_DIR)) {
    it(`${subject}: każdy wzór się składa`, () => {
      const errors: string[] = [];
      for (const file of readdirSync(join(CONTENT_DIR, subject))) {
        const topic = parse(readFileSync(join(CONTENT_DIR, subject, file), 'utf8'));
        for (const item of topic.items ?? []) {
          for (const s of strings(item)) {
            for (const m of s.matchAll(MATH_RE)) {
              const tex = m[1] ?? m[2];
              try {
                katex.renderToString(tex, { displayMode: m[1] !== undefined, throwOnError: true, strict: 'ignore' });
              } catch (e) {
                errors.push(`${item.id}: ${tex} — ${(e as Error).message.split('\n')[0]}`);
              }
            }
          }
        }
      }
      expect(errors).toEqual([]);
    });
  }
});
