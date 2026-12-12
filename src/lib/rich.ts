import katex from 'katex';

/**
 * Mini-renderer treści: $…$ (wzór w linii), $$…$$ (wzór blokowy), **pogrubienie**, *kursywa*,
 * akapity (pusta linia) i listy ("- "). Tekst jest escapowany, więc YAML nie wstrzyknie HTML-a.
 */

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

const MATH_RE = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
/** Wzory zamieniamy na znaczniki ⟦n⟧ (inline) lub ⟦n⟧D (blok), a po obróbce tekstu wstawiamy HTML KaTeX-a. */
const PH = (i: number) => `⟦${i}⟧`;
const PH_RE = /⟦(\d+)⟧/g;
const BLOCK_PH_RE = /[ \t]*\n?[ \t]*(⟦\d+⟧)D[ \t]*\n?/g;

function renderMath(tex: string, display: boolean): string {
  return katex.renderToString(tex.trim(), { displayMode: display, throwOnError: false, strict: 'ignore' });
}

function inline(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
}

export function renderRich(src: string, opts: { block?: boolean } = {}): string {
  const math: string[] = [];
  const withPh = src
    .replace(MATH_RE, (_m, display: string | undefined, inl: string | undefined) => {
      math.push(display !== undefined ? renderMath(display, true) : renderMath(inl ?? '', false));
      return display !== undefined ? `${PH(math.length - 1)}D` : PH(math.length - 1);
    })
    // wzór blokowy sam jest blokiem — nie dokładamy wokół niego łamań linii
    .replace(BLOCK_PH_RE, '$1');

  let html: string;
  if (!opts.block) {
    html = inline(escapeHtml(withPh)).replace(/\n/g, '<br>');
  } else {
    html = withPh
      .trim()
      .split(/\n\s*\n/)
      .flatMap((para) => {
        // Akapit może mieszać zwykłe linie i listę ("- …") — grupujemy kolejne linie tego samego rodzaju.
        const blocks: { list: boolean; lines: string[] }[] = [];
        for (const line of para.split('\n')) {
          const list = /^\s*-\s+/.test(line);
          const last = blocks.at(-1);
          if (last && last.list === list) last.lines.push(line);
          else blocks.push({ list, lines: [line] });
        }
        return blocks.map((b) =>
          b.list
            ? `<ul>${b.lines.map((l) => `<li>${inline(escapeHtml(l.replace(/^\s*-\s+/, '')))}</li>`).join('')}</ul>`
            : `<p>${b.lines.map((l) => inline(escapeHtml(l))).join('<br>')}</p>`,
        );
      })
      .join('');
  }
  return html.replace(PH_RE, (_m, i: string) => math[Number(i)]);
}
