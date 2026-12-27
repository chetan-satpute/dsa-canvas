import { useEffect, useMemo, useRef } from 'react';

import { highlightCode } from './highlightCode';

/**
 * JavaScript, highlighted like the theme's CodeBlock (Shiki, Tokyo Night),
 * without its title bar or copy button. The active lines (1-based: a
 * statement, which can span several) are shaded across the block's full
 * width and kept scrolled into view.
 *
 * The text steps down a size in a narrow container, so a 41-character line
 * still fits the narrowest sidebar; longer lines scroll sideways.
 */
export function CodeBlock({
  code,
  activeLines,
  fill = false,
}: {
  code: string;
  activeLines?: readonly number[];
  /** Fill the height left in a flex column, scrolling inside. */
  fill?: boolean;
}) {
  // Keyed by the lines' numbers, so a new array of the same lines doesn't
  // highlight again.
  const active = activeLines?.join(',') ?? '';
  const html = useMemo(
    () => highlightCode(code, active ? active.split(',').map(Number) : []),
    [code, active],
  );
  const block = useRef<HTMLDivElement>(null);
  // Keep the active line in view as it moves, scrolling as little as
  // possible (and not at all when it's already showing).
  useEffect(() => {
    const lines = block.current?.querySelectorAll('.line.active');
    if (!lines?.length) return;
    // The last, then the first: a statement taller than the view shows its
    // start.
    lines[lines.length - 1].scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
    lines[0].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [html]);
  return (
    <div
      className={
        fill ? '@container flex min-h-0 flex-1 flex-col' : '@container'
      }
    >
      <div
        ref={block}
        // Dark in both modes, as Tokyo Night is.
        data-theme="dark"
        className={[
          'rounded-xl border bg-[#1a1b26]',
          fill ? 'min-h-0 flex-1 overflow-auto' : 'overflow-hidden',
          // Phones scroll the code without scrollbars, to keep its width.
          'narrow:scrollbar-none narrow:[&_pre]:scrollbar-none',
          // Padding goes on each line, not the block, so the active line's
          // shading runs edge to edge.
          '[&_pre]:rounded-none [&_pre]:px-0 [&_pre]:py-2 [&_pre]:text-xs [&_pre]:leading-[1.7] @sm:[&_pre]:text-sm @sm:[&_pre]:leading-[1.7] wide:[&_pre]:py-3',
          // A line too long for the block scrolls sideways (Shiki's pre
          // scrolls). The code is at least as wide as the block and grows
          // to its longest line, and every line spans it, so padding and
          // shading reach the end of the scroll too.
          '[&_code]:inline-block [&_code]:min-w-full',
          '[&_.line]:inline-block [&_.line]:w-full [&_.line]:px-2.5',
          '[&_.line.active]:bg-[#292e42]',
        ].join(' ')}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
