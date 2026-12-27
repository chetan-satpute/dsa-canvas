import { expect } from 'vitest';

import { LinkedList } from '../../structures/LinkedList';
import type { Value } from '../../structures/scene';
import type { ListStep } from './listStep';

/** A list's nodes, as the generators take them. */
export const nodesOf = (values: readonly Value[]) =>
  new LinkedList(values).nodes();

/**
 * Every step of `steps`, each checked to be unchanged by the steps after it
 * (a copy is taken as it's yielded, and compared once the run is over).
 */
export function collect(steps: Iterable<ListStep>): ListStep[] {
  const all: ListStep[] = [];
  const copies: ListStep[] = [];
  for (const step of steps) {
    all.push(step);
    copies.push(structuredClone(step));
  }
  expect(all).toEqual(copies);
  return all;
}

/** The messages of every step on lines labelled by `lines`. */
export const messagesOn = (steps: ListStep[], lines: number[]) =>
  steps
    .filter((s) => s.lines.length && s.lines.every((l) => lines.includes(l)))
    .map((s) => s.message);

/** Checks what every run shares: lines, calls, the last step, focus. */
export function expectWellFormed(
  steps: ListStep[],
  code: readonly string[],
  call: RegExp,
) {
  expect(steps.length).toBeGreaterThan(1);
  steps.forEach((step, i) => {
    const isLast = i === steps.length - 1;
    expect(step.last).toBe(isLast);
    if (isLast) {
      expect(step.lines).toEqual([]);
      expect(step.calls).toEqual([]);
      expect(step.pointers).toEqual([]);
      expect(step.message).toMatch(/^Done: /);
    } else {
      expect(step.lines.length).toBeGreaterThan(0);
      for (const line of step.lines) {
        expect(code[line - 1], step.message).toBeDefined();
        expect(code[line - 1].trim(), step.message).not.toBe('');
      }
      expect(step.calls).toHaveLength(1);
      expect(step.calls[0].name).toMatch(call);
      expect(step.message).not.toMatch(/^Done/);
    }
    expect(step.message.trim()).not.toBe('');
    const ids = step.nodes.map((n) => n.id);
    for (const id of step.focus) expect(ids).toContain(id);
    for (const p of step.pointers) expect(ids).toContain(p.id);
    for (const n of step.nodes) if (n.next) expect(ids).toContain(n.next);
  });
}

/** The values from the head along a step's next pointers. */
export function valuesFrom(step: ListStep): Value[] {
  const byId = new Map(step.nodes.map((n) => [n.id, n]));
  const values: Value[] = [];
  for (let id = step.head; id !== null; id = byId.get(id)!.next) {
    values.push(byId.get(id)!.value);
    if (values.length > step.nodes.length) throw new Error('cycle');
  }
  return values;
}

/** A deterministic pseudo-random sequence (so failures repeat). */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
}

/** Lists of 1 to 12 small values, repeats likely, from a fixed seed. */
export function randomLists(count = 40): number[][] {
  const random = seeded(11);
  return Array.from({ length: count }, (_, i) =>
    Array.from({ length: (i % 12) + 1 }, () => Math.floor(random() * 8) - 2),
  );
}
