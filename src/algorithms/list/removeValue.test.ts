import { describe, expect, it } from 'vitest';

import { LinkedList } from '../../structures/LinkedList';
import { callSignature } from '../shared';
import type { ListStep } from './listStep';
import {
  REMOVE_VALUE_CODE,
  removeValueLines,
  removeValueSteps,
} from './removeValue';
import {
  collect,
  expectWellFormed,
  messagesOn,
  nodesOf,
  randomLists,
  valuesFrom,
} from './testUtils';

const run = (values: number[], value: number) =>
  collect(removeValueSteps(nodesOf(values), value));
const onLine =
  (label: Parameters<typeof removeValueLines>[0]) => (s: ListStep) =>
    s.lines[0] === removeValueLines(label)[0];

describe('removeValueSteps', () => {
  it('unlinks the first node holding the value, like LinkedList does', () => {
    for (const values of randomLists()) {
      for (const value of [values[0], values.at(-1)!, 1, 50]) {
        const steps = run(values, value);
        expectWellFormed(steps, REMOVE_VALUE_CODE, /^removeValue$/);
        const last = steps.at(-1)!;
        const index = values.indexOf(value);
        expect(last.found).toBe(index >= 0);
        const expected = new LinkedList(values);
        if (index >= 0) expected.removeValue(value);
        expect(valuesFrom(last)).toEqual(expected.nodes().map((n) => n.value));
        const removed = last.nodes.filter((n) => n.dropped);
        expect(removed.map((n) => last.states[n.id])).toEqual(
          index >= 0 ? ['removed'] : [],
        );
        if (index >= 0) expect(removed[0].id).toBe(nodesOf(values)[index].id);
      }
    }
  });

  it('counts its checks: two ifs, then the loop and compare per node', () => {
    for (const values of randomLists()) {
      for (const value of [values[0], values.at(-1)!, 50]) {
        const steps = run(values, value);
        const index = values.indexOf(value);
        expect(messagesOn(steps, removeValueLines('empty'))).toEqual([
          `list.head === null (node ${values[0]} === null): false`,
        ]);
        expect(messagesOn(steps, removeValueLines('head-check'))).toHaveLength(
          1,
        );
        const checks = messagesOn(steps, removeValueLines('loop'));
        const compares = messagesOn(steps, removeValueLines('compare'));
        if (index === 0) {
          expect(checks).toHaveLength(0);
          expect(compares).toHaveLength(0);
        } else if (index > 0) {
          expect(checks).toHaveLength(index);
          expect(compares).toHaveLength(index);
        } else {
          expect(checks).toHaveLength(values.length);
          expect(checks.at(-1)).toBe('current !== null (null !== null): false');
          expect(compares).toHaveLength(values.length - 1);
        }
      }
    }
  });

  it('removes the head as its own case, moving head', () => {
    const ids = nodesOf([4, 5, 6]).map((n) => n.id);
    const steps = run([4, 5, 6], 4);
    expect(steps.map((s) => s.message)).toEqual([
      'list.head === null (node 4 === null): false',
      'list.head.value === value (4 === 4): true',
      'Move head to the next node, node 5, leaving the old head out',
      'Removed 4 from the head: return true',
      'Done: 4 is removed',
    ]);
    const unlink = steps.find(onLine('unlink-head'))!;
    expect(unlink.head).toBe(ids[1]);
    expect(unlink.nodes[0]).toMatchObject({ dropped: true, next: ids[1] });
    expect(unlink.states[ids[0]]).toBe('removed');
  });

  it('links previous around the node, which drops out of the row', () => {
    const ids = nodesOf([4, 5, 6]).map((n) => n.id);
    const steps = run([4, 5, 6], 5);
    const unlink = steps.find(onLine('unlink'))!;
    expect(unlink.message).toBe('Link node 4 around node 5 to node 6');
    expect(unlink.nodes.map((n) => [n.next, n.dropped])).toEqual([
      [ids[2], false],
      [ids[2], true],
      [null, false],
    ]);
    expect(unlink.pointers).toEqual([
      { name: 'previous', id: ids[0] },
      { name: 'current', id: ids[1] },
    ]);
    expect(unlink.states).toEqual({
      [ids[0]]: 'visited',
      [ids[1]]: 'removed',
    });
    // Before the unlink, nothing moved.
    const before = steps.slice(0, steps.indexOf(unlink));
    for (const step of before) expect(step.nodes).toEqual(steps[0].nodes);
  });

  it('removes the tail, pointing previous at null', () => {
    const steps = run([4, 5], 5);
    const unlink = steps.find(onLine('unlink'))!;
    expect(unlink.message).toBe('Point node 4 at null, leaving node 5 out');
    expect(unlink.nodes[0].next).toBeNull();
  });

  it('walks previous and current together', () => {
    const ids = nodesOf([1, 2, 3]).map((n) => n.id);
    const steps = run([1, 2, 3], 3);
    const at = (label: Parameters<typeof removeValueLines>[0]) =>
      steps
        .filter(onLine(label))
        .map((s) => Object.fromEntries(s.pointers.map((p) => [p.name, p.id])));
    expect(at('init-current')).toEqual([{ previous: ids[0], current: ids[1] }]);
    expect(at('move-previous')).toEqual([
      { previous: ids[1], current: ids[1] },
    ]);
    expect(at('move-current')).toEqual([{ previous: ids[1], current: ids[2] }]);
  });

  it('ends saying so when the value is missing, changing nothing', () => {
    const steps = run([1, 2], 9);
    expect(steps.at(-2)!.lines).toEqual(removeValueLines('return-missing'));
    expect(steps.at(-1)!.message).toBe('Done: 9 is not in the list');
    for (const step of steps) {
      expect(step.nodes.map((n) => [n.next, n.dropped])).toEqual(
        nodesOf([1, 2]).map((n) => [n.nextId, false]),
      );
    }
  });

  it('can remove the only node, leaving head null', () => {
    const steps = run([7], 7);
    expect(steps.find(onLine('unlink-head'))!.message).toBe(
      'It was the only node: head becomes null',
    );
    expect(steps.at(-1)!.head).toBeNull();
    expect(steps.at(-1)!.found).toBe(true);
  });

  it('checks an empty list and returns false', () => {
    const steps = collect(removeValueSteps([], 3));
    expect(steps.map((s) => s.message)).toEqual([
      'list.head === null (null === null): true',
      "3 isn't in the list: return false",
      'Done: 3 is not in the list',
    ]);
    expect(steps.at(-1)!.found).toBe(false);
  });

  it('shows the call with the list as it is now', () => {
    const steps = run([1, 2, 3], 2);
    expect(callSignature(steps[0].calls[0])).toBe(
      'removeValue(list=[1, 2, 3], value=2)',
    );
    expect(callSignature(steps.find(onLine('unlink'))!.calls[0])).toBe(
      'removeValue(list=[1, 3], value=2)',
    );
  });
});
