import { describe, expect, it } from 'vitest';

import { callSignature } from '../shared';
import { SEARCH_CODE, searchLines, searchSteps } from './search';
import {
  collect,
  expectWellFormed,
  messagesOn,
  nodesOf,
  randomLists,
} from './testUtils';

const run = (values: number[], target: number) =>
  collect(searchSteps(nodesOf(values), target));

describe('searchSteps', () => {
  it('finds the first node holding the target, or says it is missing', () => {
    for (const values of randomLists()) {
      for (const target of [-2, 0, 3, 9]) {
        const steps = run(values, target);
        expectWellFormed(steps, SEARCH_CODE, /^search$/);
        const last = steps.at(-1)!;
        const index = values.indexOf(target);
        expect(last.found).toBe(index >= 0);
        expect(last.message).toBe(
          index >= 0
            ? `Done: found ${target}`
            : `Done: ${target} is not in the list`,
        );
        if (index >= 0) {
          const ids = nodesOf(values).map((n) => n.id);
          expect(last.states[ids[index]]).toBe('active');
        }
      }
    }
  });

  it('checks the loop and compares once per node walked', () => {
    for (const values of randomLists()) {
      for (const target of [values[0], values.at(-1)!, 50]) {
        const steps = run(values, target);
        const checks = messagesOn(steps, searchLines('loop'));
        const compares = messagesOn(steps, searchLines('compare'));
        const index = values.indexOf(target);
        if (index >= 0) {
          expect(checks).toHaveLength(index + 1);
          expect(compares).toHaveLength(index + 1);
          expect(checks.every((m) => m.endsWith(': true'))).toBe(true);
        } else {
          // The final false that ends the loop counts too.
          expect(checks).toHaveLength(values.length + 1);
          expect(checks.at(-1)).toBe('current !== null (null !== null): false');
          expect(compares).toHaveLength(values.length);
        }
      }
    }
  });

  it('narrates checks with their values', () => {
    const steps = run([4, 7], 7);
    expect(messagesOn(steps, searchLines('loop'))).toEqual([
      'current !== null (node 4 !== null): true',
      'current !== null (node 7 !== null): true',
    ]);
    expect(messagesOn(steps, searchLines('compare'))).toEqual([
      'current.value === target (4 === 7): false',
      'current.value === target (7 === 7): true',
    ]);
  });

  it('walks current along the list, marking the path visited', () => {
    const ids = nodesOf([5, 6, 7]).map((n) => n.id);
    const steps = run([5, 6, 7], 7);
    const atFound = steps.find((s) => s.lines[0] === searchLines('found')[0])!;
    expect(atFound.pointers).toEqual([{ name: 'current', id: ids[2] }]);
    expect(atFound.states).toEqual({
      [ids[0]]: 'visited',
      [ids[1]]: 'visited',
      [ids[2]]: 'active',
    });
    const compare = steps.find(
      (s) => s.lines[0] === searchLines('compare')[0],
    )!;
    expect(compare.states[ids[0]]).toBe('comparing');
  });

  it('runs current past the end when the target is missing', () => {
    const ids = nodesOf([5, 6]).map((n) => n.id);
    const steps = run([5, 6], 1);
    const advances = steps.filter(
      (s) => s.lines[0] === searchLines('advance')[0],
    );
    expect(advances.map((s) => s.pointers)).toEqual([
      [{ name: 'current', id: ids[1] }],
      [],
    ]);
    expect(steps.at(-2)!.lines).toEqual(searchLines('missing'));
    expect(steps.at(-2)!.states).toEqual({
      [ids[0]]: 'visited',
      [ids[1]]: 'visited',
    });
  });

  it('never changes the list: links and head stay put', () => {
    const start = nodesOf([3, 1, 2]);
    for (const step of run([3, 1, 2], 2)) {
      expect(step.head).toBe(start[0].id);
      expect(step.nodes.map((n) => [n.id, n.next, n.column])).toEqual(
        start.map((n, i) => [n.id, n.nextId, i]),
      );
    }
  });

  it('handles one node, repeats and missing values', () => {
    expect(run([8], 8).at(-1)!.found).toBe(true);
    expect(run([8], 9).at(-1)!.found).toBe(false);
    const ids = nodesOf([2, 2]).map((n) => n.id);
    expect(run([2, 2], 2).at(-1)!.states).toEqual({ [ids[0]]: 'active' });
    // A missing value shows as `-` and matches nothing but itself.
    const withMissing = collect(searchSteps(nodesOf([1, null]), 3));
    expect(withMissing.some((s) => s.message.includes('node -'))).toBe(true);
    expect(withMissing.at(-1)!.found).toBe(false);
    expect(collect(searchSteps(nodesOf([1, null]), null)).at(-1)!.found).toBe(
      true,
    );
  });

  it('copes with an empty list', () => {
    const steps = collect(searchSteps([], 4));
    expect(steps.map((s) => s.message)).toEqual([
      'The list is empty: current starts as null',
      'current !== null (null !== null): false',
      "4 isn't in the list: return null",
      'Done: 4 is not in the list',
    ]);
  });

  it('shows the call with the list and the target', () => {
    const steps = run([3, 1], 1);
    expect(callSignature(steps[0].calls[0])).toBe(
      'search(list=[3, 1], target=1)',
    );
  });

  it('turns every node red on the last step when the target is missing', () => {
    for (const values of [[3, 8, 5], [4], [1, 2, 1]]) {
      const last = run(values, 9).at(-1)!;
      const ids = nodesOf(values).map((n) => n.id);
      expect(last.last).toBe(true);
      expect(last.states).toEqual(
        Object.fromEntries(ids.map((id) => [id, 'missed'])),
      );
    }
  });

  it('leaves no node red when the target is found', () => {
    const steps = run([3, 8, 5], 5);
    expect(steps.flatMap((s) => Object.values(s.states))).not.toContain(
      'missed',
    );
  });
});
