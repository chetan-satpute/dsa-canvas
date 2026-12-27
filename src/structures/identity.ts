const keys = new WeakMap<object, string>();
let next = 0;

/**
 * A stable key for an object's identity (not its contents), e.g. to give
 * each structure its own React subtree. Kept in a WeakMap, so it doesn't
 * keep objects alive.
 */
export function identityKey(item: object): string {
  let key = keys.get(item);
  if (key === undefined) {
    key = `item-${next++}`;
    keys.set(item, key);
  }
  return key;
}
