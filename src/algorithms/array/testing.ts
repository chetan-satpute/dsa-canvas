/** Helpers for the array algorithms' tests. */

/** Every step a generator yields, and what it returned. */
export function collect<S, R>(iterator: Generator<S, R>) {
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

/** Arrays of 0 to 12 small values, duplicates likely. */
export function randomArrays(seed = 7, count = 40): number[][] {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, k) =>
    Array.from({ length: k % 13 }, () => Math.floor(random() * 10) - 3),
  );
}

/** How many pairs are out of order: the swaps bubble sort makes. */
export function inversions(values: readonly number[]): number {
  let count = 0;
  for (let first = 0; first < values.length; first++)
    for (let second = first + 1; second < values.length; second++)
      if (values[first] > values[second]) count++;
  return count;
}

export const ascending = (values: readonly number[]): number[] =>
  [...values].sort((x, y) => x - y);

/**
 * The label of the statement a step points at, from `labels` (null once
 * done), so tests can read a run as a sequence of statements.
 */
export function labeller<L extends string>(
  lineOf: (label: L) => number,
  labels: readonly L[],
) {
  return (step: { lines: readonly number[] }): L | null =>
    labels.find((label) => step.lines[0] === lineOf(label)) ?? null;
}
