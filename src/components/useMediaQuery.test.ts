import { afterEach, describe, expect, it, vi } from 'vitest';

import css from '../index.css?raw';
import { subscribeTo, WIDE_QUERY } from './useMediaQuery';

describe('WIDE_QUERY', () => {
  it('is the same query as the `wide:` variant the styles use', () => {
    expect(css).toContain(`@custom-variant wide (@media ${WIDE_QUERY});`);
  });

  it('has a `narrow:` variant that is exactly its opposite', () => {
    expect(css).toContain(
      `@custom-variant narrow (@media not all and ${WIDE_QUERY});`,
    );
  });

  it('needs landscape, so portrait tablets get the phone layout', () => {
    expect(WIDE_QUERY).toContain('(orientation: landscape)');
  });
});

describe('subscribeTo', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A fake matchMedia whose lists record their listeners. */
  function stubMatchMedia() {
    const listeners = new Map<string, Set<() => void>>();
    const matchMedia = vi.fn((query: string) => {
      const set = listeners.get(query) ?? new Set();
      listeners.set(query, set);
      return {
        addEventListener: (_: string, fn: () => void) => set.add(fn),
        removeEventListener: (_: string, fn: () => void) => set.delete(fn),
      };
    });
    vi.stubGlobal('window', { matchMedia });
    return listeners;
  }

  it('gives one function per query, so React keeps its subscription', () => {
    expect(subscribeTo('(min-width: 1px)')).toBe(
      subscribeTo('(min-width: 1px)'),
    );
    expect(subscribeTo('(min-width: 1px)')).not.toBe(
      subscribeTo('(min-width: 2px)'),
    );
  });

  it('listens for changes to its query until unsubscribed', () => {
    const listeners = stubMatchMedia();
    const onChange = () => {};
    const unsubscribe = subscribeTo('(pointer: coarse)')(onChange);
    expect([...listeners.get('(pointer: coarse)')!]).toEqual([onChange]);
    unsubscribe();
    expect(listeners.get('(pointer: coarse)')!.size).toBe(0);
  });
});
