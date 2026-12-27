import { createHighlighterCoreSync } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import javascript from 'shiki/langs/javascript.mjs';
import tokyoNight from 'shiki/themes/tokyo-night.mjs';

// From the theme (celestial-theme CodeBlock): Shiki with Tokyo Night, here
// with only the JavaScript grammar.
const highlighter = createHighlighterCoreSync({
  themes: [tokyoNight],
  langs: [javascript],
  engine: createJavaScriptRegexEngine(),
});

/** Tokyo Night's comments and tag brackets are too faint to read (2.5:1 and 3.4:1). */
export const READABLE: Record<string, string> = {
  '#51597d': '#8189b5',
  '#5a638c': '#8189b5',
  '#646e9c': '#8189b5',
  '#ba3c97': '#cb62ac',
};

/**
 * JavaScript `code` as highlighted HTML (a `pre.shiki`). The active lines
 * (1-based: one, several, or none) get the `active` class.
 */
export function highlightCode(
  code: string,
  active?: number | readonly number[] | null,
): string {
  const activeLines = new Set(
    active === null || active === undefined
      ? []
      : typeof active === 'number'
        ? [active]
        : active,
  );
  return highlighter.codeToHtml(code, {
    lang: 'javascript',
    theme: 'tokyo-night',
    colorReplacements: READABLE,
    transformers: [
      {
        line(node, line) {
          if (activeLines.has(line)) this.addClassToHast(node, 'active');
        },
      },
    ],
  });
}

/** A piece of highlighted code and its colour. */
export type Token = { content: string; color: string };

/**
 * One line of JavaScript as coloured pieces, for highlighting inline (a
 * call stack entry) where a whole `pre` won't do.
 */
export function highlightTokens(line: string): Token[] {
  const [tokens = []] = highlighter.codeToTokensBase(line, {
    lang: 'javascript',
    theme: 'tokyo-night',
  });
  return tokens
    .filter((t) => t.content !== '')
    .map((t) => {
      const color = (t.color ?? '#a9b1d6').toLowerCase();
      return { content: t.content, color: READABLE[color] ?? color };
    });
}
