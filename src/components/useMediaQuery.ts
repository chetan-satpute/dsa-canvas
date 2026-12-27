import { useSyncExternalStore } from 'react';

/**
 * Where the sidebar is one side island; below it, the phone layout. Needs a
 * landscape screen as well as width, since width alone can't tell a tablet
 * held upright from one turned sideways (a 12.9" iPad upright and a 10.2"
 * one sideways are both 1024px wide). The `wide:` variant in index.css is
 * this same query.
 */
export const WIDE_QUERY = '(min-width: 48rem) and (orientation: landscape)';

/** Whether a CSS media query matches, updated as it changes. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}
