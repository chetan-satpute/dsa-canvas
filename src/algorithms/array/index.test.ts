import { describe, expect, it } from 'vitest';

import { ArrayStructure } from '../../structures/ArrayStructure';
import { LinkedList } from '../../structures/LinkedList';
import type { Value } from '../../structures/scene';
import type { AlgorithmRun, RunStep } from '../run';
import { heldId } from './arrayScene';
import { ARRAY_PROGRAMS } from './index';

const SORTS = [
  'bubble-sort',
  'selection-sort',
  'insertion-sort',
  'quick-sort',
] as const;
const SEARCHES = ['linear-search', 'binary-search'] as const;

/** The longest code line a phone-width sidebar shows without scrolling. */
const MAX_LINE = 47;

const start = (
  id: string,
  array: ArrayStructure,
  inputs: Record<string, string> = {},
) => {
  const started = ARRAY_PROGRAMS[id].start(array, inputs);
  if (!started.ok) throw new Error(started.error);
  return started.run;
};
const toEnd = (run: AlgorithmRun): RunStep => {
  let step = run.next();
  while (!step.last) step = run.next();
  return step;
};
const values = (array: ArrayStructure): Value[] =>
  Array.from({ length: array.size }, (_, k) => array.get(k));

describe('ARRAY_PROGRAMS', () => {
  it('has exactly the array algorithms of this area', () => {
    expect(Object.keys(ARRAY_PROGRAMS).sort()).toEqual(
      [...SEARCHES, ...SORTS].sort(),
    );
  });

  it('sums each up in a line or two, and says what it needs', () => {
    for (const [id, program] of Object.entries(ARRAY_PROGRAMS)) {
      expect(program.summary, id).not.toBe('');
      expect(program.summary.length, id).toBeLessThanOrEqual(140);
      expect(program.inputs, id).toMatch(/\.$/);
    }
  });

  it('writes code beginners can read, that fits a phone', () => {
    for (const [id, program] of Object.entries(ARRAY_PROGRAMS)) {
      expect(program.code.join('\n').match(/\b[a-zA-Z_$]\b/g), id).toBeNull();
      for (const line of program.code) {
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(MAX_LINE);
        expect(line).not.toMatch(/\t|\s$/);
      }
    }
  });

  it('asks searches for a target, and sorts for nothing', () => {
    for (const id of SEARCHES)
      expect(ARRAY_PROGRAMS[id].fields).toEqual([
        { name: 'target', kind: 'value', label: 'Value to find' },
      ]);
    for (const id of SORTS) expect(ARRAY_PROGRAMS[id].fields).toBeUndefined();
  });
});

describe('starting a search', () => {
  it.each(SEARCHES)('%s wants a whole number to find', (id) => {
    const array = new ArrayStructure([1, 2, 3]);
    for (const target of [undefined, '', '  ', 'x', '1.5', '1000']) {
      const started = ARRAY_PROGRAMS[id].start(
        array,
        target === undefined ? {} : { target },
      );
      expect(started, String(target)).toMatchObject({
        ok: false,
        field: 'target',
      });
    }
    expect(ARRAY_PROGRAMS[id].start(array, { target: ' 2 ' }).ok).toBe(true);
  });

  it('refuses binary search on an unsorted array', () => {
    const started = ARRAY_PROGRAMS['binary-search'].start(
      new ArrayStructure([3, 1, 2]),
      { target: '1' },
    );
    expect(started).toEqual({
      ok: false,
      error: 'Binary search needs a sorted array: sort it first',
    });
  });

  it('checks the target before the order', () => {
    const started = ARRAY_PROGRAMS['binary-search'].start(
      new ArrayStructure([3, 1, 2]),
      { target: '' },
    );
    expect(started).toMatchObject({ ok: false, field: 'target' });
  });

  it.each(SEARCHES)('%s finds the target and changes nothing', (id) => {
    const array = new ArrayStructure([1, 4, 9], { capacity: 4 });
    const run = start(id, array, { target: '4' });
    const first = run.next();
    expect(first.calls[0]).toMatch(/array=\[1, 4, 9\], target=4\)$/);
    expect(toEnd(run).message).toBe('Done: found 4 at index 1');
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(array)).toEqual([1, 4, 9]);
    expect(array.capacity).toBe(4);
  });

  it('only runs on arrays', () => {
    expect(() =>
      ARRAY_PROGRAMS['linear-search'].start(new LinkedList([1]), {
        target: '1',
      }),
    ).toThrow(TypeError);
  });
});

describe.each(SORTS)('%s runs', (id) => {
  it('step through to a last step without touching the array', () => {
    const array = new ArrayStructure([3, 1, 2], { capacity: 5 });
    const run = start(id, array);
    const first = run.next();
    expect(first.last).toBe(false);
    expect(first.lines.length).toBeGreaterThan(0);
    expect(first.calls[0]).toMatch(/^\w+\(array=\[3, 1, 2\]/);
    const last = toEnd(run);
    expect(last).toMatchObject({ last: true, lines: [], calls: [] });
    expect(values(array)).toEqual([3, 1, 2]);
  });

  it('keep giving the last step once there', () => {
    const run = start(id, new ArrayStructure([2, 1]));
    const last = toEnd(run);
    expect(run.next().message).toBe(last.message);
  });

  it('sort the array on finish, keeping its capacity', () => {
    const array = new ArrayStructure([3, null, 1, 2], { capacity: 6 });
    const run = start(id, array);
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(array)).toEqual([1, 2, 3, null]);
    expect(array.capacity).toBe(6);
  });

  it('change nothing if finished early', () => {
    const array = new ArrayStructure([3, 1, 2]);
    const run = start(id, array);
    run.next();
    run.next();
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(array)).toEqual([3, 1, 2]);
  });

  it('draw each step where the array is now, at its capacity now', () => {
    const array = new ArrayStructure([2, 1], { origin: { x: 0, y: 0 } });
    const step = start(id, array).next();
    const before = step.picture();
    array.origin = { x: 50, y: 20 };
    const after = step.picture();
    expect(after.scene.nodes[0].center).toEqual({
      x: before.scene.nodes[0].center.x + 50,
      y: before.scene.nodes[0].center.y + 20,
    });
    expect(after.focus!.x).toBe(before.focus!.x + 50);
    array.insert(2, 5); // grows the capacity
    const grown = step
      .picture()
      .scene.nodes.filter((n) => n.id.startsWith('cell-'));
    expect(grown).toHaveLength(array.capacity);
  });
});

describe('held values', () => {
  it('insertion sort draws current below the array', () => {
    const run = start('insertion-sort', new ArrayStructure([2, 1]));
    let step = run.next();
    while (!/^Hold/.test(step.message)) step = run.next();
    const ids = step.picture().scene.nodes.map((n) => n.id);
    expect(ids).toContain(heldId('current'));
  });

  it('quick sort draws the pivot below the array', () => {
    const run = start('quick-sort', new ArrayStructure([2, 1]));
    let step = run.next();
    while (!/^The pivot/.test(step.message)) step = run.next();
    const ids = step.picture().scene.nodes.map((n) => n.id);
    expect(ids).toContain(heldId('pivot'));
  });
});
