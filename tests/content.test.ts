import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { SUBJECT_IDS, topicSchema, type Topic } from '../src/content/schema';

const CONTENT_DIR = join(__dirname, '..', 'content');

function yamlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return yamlFiles(full);
    return /\.ya?ml$/.test(name) ? [full] : [];
  });
}

const files = yamlFiles(CONTENT_DIR);

describe('baza treści', () => {
  it('ma co najmniej jeden dział w każdym przedmiocie', () => {
    for (const subject of SUBJECT_IDS) {
      expect(files.some((f) => relative(CONTENT_DIR, f).split(sep)[0] === subject), subject).toBe(true);
    }
  });

  const topics: Topic[] = [];

  it.each(files.map((f) => [relative(CONTENT_DIR, f), f]))('%s jest zgodny ze schematem', (rel, full) => {
    const result = topicSchema.safeParse(parse(readFileSync(full, 'utf8')));
    if (!result.success) {
      const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
      throw new Error(`${rel}\n${msg}`);
    }
    expect(result.data.subject, 'pole subject musi pasować do folderu').toBe(rel.split(sep)[0]);
    topics.push(result.data);
  });

  it('ma unikalne id działów i pozycji', () => {
    const seen = new Map<string, string>();
    for (const t of topics) {
      for (const id of [t.id, ...t.items.map((i) => i.id)]) {
        expect(seen.has(id), `duplikat id "${id}" (${seen.get(id)} i ${t.id})`).toBe(false);
        seen.set(id, t.id);
      }
    }
  });
});
