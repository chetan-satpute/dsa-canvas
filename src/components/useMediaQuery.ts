import { useSyncExternalStore } from 'react';

/**
 * Where the sidebar is one side island; below it, the phone layout. Needs a
 * landscape screen as well as width, since width alone can't tell a tablet
 * held upright from one turned sideways (a 12.9" iPad upright and a 10.2"
 * one sideways are both 1024px wide). The `wide:` variant in index.css is
 * this same query.
 */
export const WIDE_QUERY = '(min-width: 48rem) and (orientation: landscape)';

type Subscribe = (onChange: () => void) => () => void;
const subscribers = new Map<string, Subscribe>();

/**
 * Subscribes to changes of `query`: the same function every time for one
 * query. useSyncExternalStore resubscribes whenever it gets a new function,
 * which would otherwise mean on every render.
 */
export function subscribeTo(query: string): Subscribe {
  let subscribe = subscribers.get(query);
  if (!subscribe) {
    subscribe = (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    };
    subscribers.set(query, subscribe);
  }
  return subscribe;
}

/** Whether a CSS media query matches, updated as it changes. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    subscribeTo(query),
    () => window.matchMedia(query).matches,
  );
}
