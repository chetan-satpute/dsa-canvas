import { describe, expect, it } from 'vitest';

import { callSignature } from '../shared';
import { REVERSE_CODE, reverseLines, reverseSteps } from './reverse';
import {
  collect,
  expectWellFormed,
  messagesOn,
  nodesOf,
  randomLists,
  valuesFrom,
} from './testUtils';

const run = (values: number[]) => collect(reverseSteps(nodesOf(values)));
const onLine =
  (label: Parameters<typeof reverseLines>[0]) => (s: { lines: number[] }) =>
    s.lines[0] === reverseLines(label)[0];

describe('reverseSteps', () => {
  it('ends with the list reversed, the same nodes relinked', () => {
    for (const values of randomLists()) {
      const steps = run(values);
      expectWellFormed(steps, REVERSE_CODE, /^reverse$/);
      const last = steps.at(-1)!;
      expect(valuesFrom(last)).toEqual([...values].reverse());
      const ids = nodesOf(values).map((n) => n.id);
      expect(last.head).toBe(ids.at(-1));
      expect(last.nodes.map((n) => n.id)).toEqual(ids);
      expect(last.message).toBe(
        `Done: the list is reversed: [${[...values].reverse().join(', ')}]`,
      );
    }
  });

  it('checks the loop once per node, and once more to stop', () => {
    for (const values of randomLists()) {
      const checks = messagesOn(run(values), reverseLines('loop'));
      expect(checks).toHaveLength(values.length + 1);
      expect(checks.at(-1)).toBe('current !== null (null !== null): false');
    }
  });

  it('flips one edge per flip step, keeping every node in place', () => {
    const values = [1, 2, 3, 4];
    const ids = nodesOf(values).map((n) => n.id);
    const steps = run(values);
    const flips = steps.filter(onLine('flip'));
    expect(flips.map((s) => s.nodes.map((n) => n.next))).toEqual([
      [null, ids[2], ids[3], null],
      [null, ids[0], ids[3], null],
      [null, ids[0], ids[1], null],
      [null, ids[0], ids[1], ids[2]],
    ]);
    for (const step of steps)
      expect(step.nodes.map((n) => [n.column, n.dropped])).toEqual(
        values.map((_, i) => [i, false]),
      );
    // Between flips, the links don't change.
    for (let i = 1; i < steps.length; i++) {
      if (onLine('flip')(steps[i])) continue;
      expect(steps[i].nodes).toEqual(steps[i - 1].nodes);
    }
  });

  it('moves head only at the end', () => {
    const ids = nodesOf([1, 2, 3]).map((n) => n.id);
    const steps = run([1, 2, 3]);
    const setHead = steps.findIndex(onLine('set-head'));
    steps.forEach((step, i) =>
      expect(step.head).toBe(i < setHead ? ids[0] : ids[2]),
    );
  });

  it('places previous, current and next as the code does', () => {
    const ids = nodesOf([1, 2, 3]).map((n) => n.id);
    const steps = run([1, 2, 3]);
    const pointers = (s: (typeof steps)[number]) =>
      Object.fromEntries(s.pointers.map((p) => [p.name, p.id]));
    expect(pointers(steps.find(onLine('init-previous'))!)).toEqual({});
    expect(pointers(steps.find(onLine('init-current'))!)).toEqual({
      current: ids[0],
    });
    expect(pointers(steps.find(onLine('save-next'))!)).toEqual({
      current: ids[0],
      next: ids[1],
    });
    const moves = steps.filter(onLine('move-current'));
    expect(moves.map(pointers)).toEqual([
      { current: ids[1], next: ids[1], previous: ids[0] },
      { current: ids[2], next: ids[2], previous: ids[1] },
      { previous: ids[2] },
    ]);
    // next is gone once the loop body ends.
    expect(steps.filter(onLine('loop')).every((s) => !pointers(s).next)).toBe(
      true,
    );
  });

  it('marks turned nodes visited and the current one active', () => {
    const ids = nodesOf([1, 2, 3]).map((n) => n.id);
    const steps = run([1, 2, 3]);
    const flips = steps.filter(onLine('flip'));
    expect(flips[1].states).toEqual({
      [ids[0]]: 'visited',
      [ids[1]]: 'active',
    });
    expect(steps.at(-1)!.states).toEqual({
      [ids[0]]: 'visited',
      [ids[1]]: 'visited',
      [ids[2]]: 'visited',
    });
  });

  it('narrates the flips', () => {
    const steps = run([4, 9]);
    expect(steps.filter(onLine('flip')).map((s) => s.message)).toEqual([
      'Point node 4 at null: it will be the tail',
      'Point node 9 back at node 4',
    ]);
  });

  it('handles one node and an empty list', () => {
    const one = run([7]);
    expect(valuesFrom(one.at(-1)!)).toEqual([7]);
    expect(messagesOn(one, reverseLines('loop'))).toHaveLength(2);
    const empty = collect(reverseSteps([]));
    expect(empty.at(-1)).toMatchObject({ head: null, last: true });
  });

  it('shows the call with the list as it is now', () => {
    const steps = run([1, 2, 3]);
    expect(callSignature(steps[0].calls[0])).toBe('reverse(list=[1, 2, 3])');
    // Once the head's next is turned to null, the list from head is one node.
    expect(callSignature(steps.find(onLine('flip'))!.calls[0])).toBe(
      'reverse(list=[1])',
    );
    expect(callSignature(steps.find(onLine('set-head'))!.calls[0])).toBe(
      'reverse(list=[3, 2, 1])',
    );
  });
});
