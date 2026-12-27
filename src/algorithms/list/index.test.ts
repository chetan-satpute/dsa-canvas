import { describe, expect, it } from 'vitest';

import { ArrayStructure } from '../../structures/ArrayStructure';
import { LinkedList } from '../../structures/LinkedList';
import type { AlgorithmRun, RunStep } from '../run';
import { LIST_PROGRAMS } from './index';

const MAX_LINE = 47;

const values = (list: LinkedList) => list.nodes().map((n) => n.value);
const ids = (list: LinkedList) => list.nodes().map((n) => n.id);

function start(id: string, list: LinkedList, inputs = {}): AlgorithmRun {
  const started = LIST_PROGRAMS[id].start(list, inputs);
  if (!started.ok) throw new Error(started.error);
  return started.run;
}

function toEnd(run: AlgorithmRun): RunStep {
  let step = run.next();
  while (!step.last) step = run.next();
  return step;
}

describe('LIST_PROGRAMS', () => {
  it('has the four list algorithms', () => {
    expect(Object.keys(LIST_PROGRAMS).sort()).toEqual([
      'insert-head',
      'remove-value',
      'reverse',
      'search',
    ]);
  });

  it('writes short, readable code and summaries', () => {
    for (const [id, program] of Object.entries(LIST_PROGRAMS)) {
      expect(program.summary.length, id).toBeLessThanOrEqual(140);
      expect(program.inputs, id).not.toBe('');
      const code = program.code.join('\n');
      expect(code.match(/\b[a-zA-Z_$]\b/g), id).toBeNull();
      for (const line of program.code) {
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(MAX_LINE);
        expect(line).not.toMatch(/\t|\s$/);
      }
    }
  });

  it('names its fields as the brief does', () => {
    expect(LIST_PROGRAMS.search.fields).toEqual([
      { name: 'target', kind: 'value', label: 'Value to find' },
    ]);
    expect(LIST_PROGRAMS.reverse.fields).toBeUndefined();
    expect(LIST_PROGRAMS['insert-head'].fields?.map((f) => f.name)).toEqual([
      'value',
    ]);
    expect(LIST_PROGRAMS['remove-value'].fields?.map((f) => f.name)).toEqual([
      'value',
    ]);
  });

  it.each([
    ['search', 'target'],
    ['insert-head', 'value'],
    ['remove-value', 'value'],
  ])('%s refuses a bad %s, naming the field', (id, field) => {
    const list = new LinkedList([1, 2]);
    for (const text of ['', 'abc', '1000', '1.5']) {
      const started = LIST_PROGRAMS[id].start(list, { [field]: text });
      expect(started.ok).toBe(false);
      if (!started.ok) expect(started.field).toBe(field);
    }
    expect(LIST_PROGRAMS[id].start(list, {}).ok).toBe(false);
  });

  it('only runs on linked lists', () => {
    expect(() =>
      LIST_PROGRAMS.reverse.start(new ArrayStructure([1]), {}),
    ).toThrow(TypeError);
  });

  it('steps through without touching the list until finish', () => {
    for (const [id, inputs] of [
      ['search', { target: '2' }],
      ['reverse', {}],
      ['insert-head', { value: '9' }],
      ['remove-value', { value: '2' }],
    ] as const) {
      const list = new LinkedList([1, 2, 3]);
      const before = list.nodes();
      const run = start(id, list, inputs);
      const first = run.next();
      expect(first.last).toBe(false);
      expect(first.calls).toHaveLength(1);
      expect(toEnd(run)).toMatchObject({ last: true, lines: [], calls: [] });
      expect(list.nodes()).toEqual(before);
    }
  });

  it('finishing early changes nothing', () => {
    const list = new LinkedList([1, 2, 3]);
    const run = start('reverse', list);
    run.next();
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(list)).toEqual([1, 2, 3]);
  });

  it('search changes nothing on finish', () => {
    const list = new LinkedList([1, 2, 3]);
    const before = list.nodes();
    const run = start('search', list, { target: '3' });
    expect(toEnd(run).message).toBe('Done: found 3');
    expect(run.finish()).toEqual({ deleted: false });
    expect(list.nodes()).toEqual(before);
  });

  it('reverse relinks the same nodes on finish', () => {
    const list = new LinkedList([1, 2, 3]);
    const before = ids(list);
    const run = start('reverse', list);
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(list)).toEqual([3, 2, 1]);
    expect(ids(list)).toEqual([...before].reverse());
  });

  it('insert-head adds the node it showed, keeping its id', () => {
    const list = new LinkedList([1, 2]);
    const run = start('insert-head', list, { value: ' 7 ' });
    const shownId = run.next().picture().scene.nodes[0].id;
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(list)).toEqual([7, 1, 2]);
    expect(ids(list)[0]).toBe(shownId);
  });

  it('insert-head leaves every node where its last step drew it', () => {
    const list = new LinkedList([1, 2], { origin: { x: 40, y: 80 } });
    const run = start('insert-head', list, { value: '7' });
    const shown = toEnd(run).picture().scene.nodes;
    run.finish();
    const centers = (nodes: { id: string; center: unknown }[]) =>
      Object.fromEntries(nodes.map((n) => [n.id, n.center]));
    expect(centers(list.layout().nodes)).toEqual(centers(shown));
  });

  it('remove-value removes the value on finish', () => {
    const list = new LinkedList([1, 2, 3]);
    const run = start('remove-value', list, { value: '2' });
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(list)).toEqual([1, 3]);
  });

  it('remove-value changes nothing when the value is missing', () => {
    const list = new LinkedList([1, 2]);
    const run = start('remove-value', list, { value: '5' });
    expect(toEnd(run).message).toBe('Done: 5 is not in the list');
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(list)).toEqual([1, 2]);
  });

  it('remove-value deletes the structure when it takes the last node', () => {
    const list = new LinkedList([4]);
    const run = start('remove-value', list, { value: '4' });
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: true });
    expect(list.size).toBe(0);
  });

  it('draws each step where the list is now', () => {
    const list = new LinkedList([2, 1], { origin: { x: 0, y: 0 } });
    const step = start('search', list, { target: '1' }).next();
    const before = step.picture();
    list.origin = { x: 50, y: 20 };
    const after = step.picture();
    expect(after.scene.nodes[0].center).toEqual({
      x: before.scene.nodes[0].center.x + 50,
      y: before.scene.nodes[0].center.y + 20,
    });
    expect(after.focus!.x).toBe(before.focus!.x + 50);
  });
});
