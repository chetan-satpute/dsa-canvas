import { Heap, parentOf } from '../../structures/Heap';

/** Every step a generator yields, and what it returned. */
export function collect<S, R>(iterator: Iterator<S, R>) {
  const steps: S[] = [];
  for (;;) {
    const next = iterator.next();
    if (next.done) return { steps, result: next.value };
    steps.push(next.value);
  }
}

/** A deterministic pseudo-random sequence (so failures repeat). */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
}

/** Heaps (as arrays) of 0 to 24 values, duplicates included. */
export function randomHeaps(count = 50, seed = 5): number[][] {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, i) =>
    new Heap(
      Array.from({ length: i % 25 }, () => Math.floor(random() * 21) - 10),
    ).values(),
  );
}

/** Whether no value is smaller than its parent. */
export const isHeap = (values: readonly number[]) =>
  values.every((value, k) => k === 0 || values[parentOf(k)] <= value);
