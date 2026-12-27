import { describe, expect, it } from 'vitest';

import { highlightCode, highlightTokens, READABLE } from './highlightCode';

const CODE = 'function f(a) {\n  // half\n  return a / 2;\n}';

describe('highlightCode', () => {
  it('renders a Tokyo Night pre with one span per line', () => {
    const html = highlightCode(CODE);
    expect(html).toMatch(/^<pre class="shiki tokyo-night"/);
    expect(html.match(/class="line/g)).toHaveLength(4);
  });

  it('marks only the active line', () => {
    const html = highlightCode(CODE, 3);
    const lines = html.match(/<span class="line[^"]*"/g)!;
    expect(lines).toEqual([
      '<span class="line"',
      '<span class="line"',
      '<span class="line active"',
      '<span class="line"',
    ]);
    expect(highlightCode(CODE, null)).not.toContain('active');
    expect(highlightCode(CODE, 99)).not.toContain('active');
  });

  it('brightens the faint comment colour', () => {
    const html = highlightCode(CODE).toLowerCase();
    for (const faint of Object.keys(READABLE))
      expect(html).not.toContain(faint);
    expect(html).toContain('#8189b5');
  });

  it('escapes the code', () => {
    expect(highlightCode('a < b && c')).not.toMatch(/a <\s*b/);
  });
});

describe('highlightTokens', () => {
  it('splits one line into coloured pieces that join back up', () => {
    const code = 'mergeSort(array=[4, 9])';
    const tokens = highlightTokens(code);
    expect(tokens.map((t) => t.content).join('')).toBe(code);
    expect(tokens.length).toBeGreaterThan(1);
    expect(new Set(tokens.map((t) => t.color)).size).toBeGreaterThan(1);
    for (const t of tokens) expect(t.color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('brightens the faint comment colour', () => {
    const [comment] = highlightTokens('// returned');
    expect(comment.color).toBe('#8189b5');
  });

  it('handles an empty line', () => {
    expect(highlightTokens('')).toEqual([]);
  });
});

describe('highlightCode with several active lines', () => {
  it('marks every active line', () => {
    const lines = highlightCode(CODE, [2, 3]).match(
      /<span class="line[^"]*"/g,
    )!;
    expect(lines).toEqual([
      '<span class="line"',
      '<span class="line active"',
      '<span class="line active"',
      '<span class="line"',
    ]);
  });
});
