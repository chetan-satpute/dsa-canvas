import { describe, expect, it } from 'vitest';

import { callSignature } from '../shared';
import {
  INSERT_HEAD_CODE,
  insertHeadLines,
  insertHeadSteps,
} from './insertHead';
import {
  collect,
  expectWellFormed,
  nodesOf,
  randomLists,
  valuesFrom,
} from './testUtils';

const run = (values: number[], value: number) =>
  collect(insertHeadSteps(nodesOf(values), value, 'new'));

describe('insertHeadSteps', () => {
  it('creates, links, then moves head, in three steps', () => {
    const steps = run([3, 8], 1);
    expectWellFormed(steps, INSERT_HEAD_CODE, /^insertHead$/);
    expect(steps.map((s) => s.lines)).toEqual([
      insertHeadLines('create'),
      insertHeadLines('link'),
      insertHeadLines('set-head'),
      [],
    ]);
    expect(steps.map((s) => s.message)).toEqual([
      'Create a new node holding 1, linked to nothing yet',
      'Point the new node at the head, node 3',
      'The new node, node 1, is the new head',
      'Done: 1 is the new head',
    ]);
  });

  it('puts the new node left of the head, unlinked until linked', () => {
    const ids = nodesOf([3, 8]).map((n) => n.id);
    const [create, link, setHead, done] = run([3, 8], 1);
    for (const step of [create, link, setHead, done]) {
      expect(step.nodes.map((n) => [n.id, n.column])).toEqual([
        ['new', -1],
        [ids[0], 0],
        [ids[1], 1],
      ]);
    }
    expect(create.nodes[0].next).toBeNull();
    expect(create.head).toBe(ids[0]);
    expect(link.nodes[0].next).toBe(ids[0]);
    expect(link.head).toBe(ids[0]);
    expect(setHead.head).toBe('new');
    expect(create.pointers).toEqual([{ name: 'newNode', id: 'new' }]);
    expect(create.states).toEqual({ new: 'active' });
  });

  it('ends with the value in front, for any list', () => {
    for (const values of randomLists(20)) {
      const steps = run(values, 5);
      expectWellFormed(steps, INSERT_HEAD_CODE, /^insertHead$/);
      expect(valuesFrom(steps.at(-1)!)).toEqual([5, ...values]);
      // The list before it never changes.
      for (const step of steps)
        expect(step.nodes.slice(1).map((n) => n.next)).toEqual(
          nodesOf(values).map((n) => n.nextId),
        );
    }
  });

  it('starts an empty list', () => {
    const steps = collect(insertHeadSteps([], 4, 'new'));
    expect(steps[1].message).toBe('The list is empty: newNode.next stays null');
    expect(steps.at(-1)!.nodes).toEqual([
      { id: 'new', value: 4, next: null, column: 0, dropped: false },
    ]);
    expect(steps.at(-1)!.head).toBe('new');
  });

  it('shows the call with the list as it is now', () => {
    const calls = run([3, 8], 1)
      .slice(0, 3)
      .map((s) => callSignature(s.calls[0]));
    expect(calls).toEqual([
      'insertHead(list=[3, 8], value=1)',
      'insertHead(list=[3, 8], value=1)',
      'insertHead(list=[1, 3, 8], value=1)',
    ]);
  });
});
