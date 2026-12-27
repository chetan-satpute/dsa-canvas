import { describe, expect, it } from 'vitest';

import { HEAP_PROGRAMS } from '.';
import { ArrayStructure } from '../../structures/ArrayStructure';
import { Heap } from '../../structures/Heap';
import type { AlgorithmRun } from '../run';

const toEnd = (run: AlgorithmRun) => {
  let step = run.next();
  while (!step.last) step = run.next();
  return step;
};

const start = (id: string, heap: Heap, inputs: Record<string, string> = {}) => {
  const started = HEAP_PROGRAMS[id].start(heap, inputs);
  if (!started.ok) throw new Error(started.error);
  return started.run;
};

describe('HEAP_PROGRAMS', () => {
  it('has push and pop', () => {
    expect(Object.keys(HEAP_PROGRAMS)).toEqual(['push', 'pop']);
    expect(HEAP_PROGRAMS.push.fields).toEqual([
      { name: 'value', kind: 'value', label: 'Value to add' },
    ]);
    expect(HEAP_PROGRAMS.pop.fields ?? []).toEqual([]);
  });

  it('writes code beginners can read, fitting a phone-width sidebar', () => {
    for (const [id, program] of Object.entries(HEAP_PROGRAMS)) {
      expect(program.code.join('\n').match(/\b[a-zA-Z_$]\b/g), id).toBeNull();
      for (const line of program.code) {
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(47);
        expect(line).not.toMatch(/\t|\s$/);
      }
      expect(program.summary.length).toBeGreaterThan(0);
      expect(program.summary.length).toBeLessThanOrEqual(140);
      expect(program.inputs).not.toBe('');
    }
  });
});

describe('push runs', () => {
  it('refuses bad input, naming the field', () => {
    const heap = new Heap([1, 2]);
    for (const value of ['', 'abc', '1.5', '1000']) {
      const started = HEAP_PROGRAMS.push.start(heap, { value });
      expect(started).toMatchObject({ ok: false, field: 'value' });
    }
    expect(HEAP_PROGRAMS.push.start(heap, {})).toMatchObject({
      ok: false,
      field: 'value',
    });
  });

  it('only runs on heaps', () => {
    expect(() =>
      HEAP_PROGRAMS.push.start(new ArrayStructure([1]), { value: '1' }),
    ).toThrow(TypeError);
  });

  it('steps to the end without touching the heap, then pushes on finish', () => {
    const heap = new Heap([1, 3, 2]);
    const run = start('push', heap, { value: '0' });
    const first = run.next();
    expect(first.calls).toEqual(['push(heap=[1, 3, 2, 0], value=0)']);
    const last = toEnd(run);
    expect(last).toMatchObject({ last: true, lines: [], calls: [] });
    expect(heap.values()).toEqual([1, 3, 2]);
    expect(run.finish()).toEqual({ deleted: false });
    expect(heap.values()).toEqual([0, 1, 2, 3]);
  });

  it('changes nothing if finished early', () => {
    const heap = new Heap([1, 3, 2]);
    const run = start('push', heap, { value: '0' });
    run.next();
    expect(run.finish()).toEqual({ deleted: false });
    expect(heap.values()).toEqual([1, 3, 2]);
  });

  it('keeps giving the last step once there', () => {
    const run = start('push', new Heap([1]), { value: '5' });
    const last = toEnd(run);
    expect(run.next().message).toBe(last.message);
  });

  it('draws each step where the heap is now', () => {
    const heap = new Heap([2, 1], { origin: { x: 0, y: 0 } });
    const step = start('push', heap, { value: '0' }).next();
    const before = step.picture().scene.nodes[0].center;
    heap.origin = { x: 50, y: 20 };
    const after = step.picture().scene.nodes[0].center;
    expect(after).toEqual({ x: before.x + 50, y: before.y + 20 });
  });
});

describe('pop runs', () => {
  it('refuses an empty heap', () => {
    expect(HEAP_PROGRAMS.pop.start(new Heap([]), {})).toMatchObject({
      ok: false,
      error: expect.stringMatching(/empty/),
    });
  });

  it('pops the smallest on finish', () => {
    const heap = new Heap([4, 1, 3, 2]);
    const run = start('pop', heap);
    expect(run.next().calls).toEqual(['pop(heap=[1, 2, 3, 4])']);
    toEnd(run);
    expect(heap.values()).toEqual([1, 2, 3, 4]);
    expect(run.finish()).toEqual({ deleted: false });
    expect(heap.values()).toEqual([2, 4, 3]);
  });

  it('deletes the heap when it pops the last value', () => {
    const heap = new Heap([7]);
    const run = start('pop', heap);
    const last = toEnd(run);
    expect(last.picture().scene.nodes.map((n) => n.state)).toEqual([
      'removed',
      'removed',
    ]);
    expect(run.finish()).toEqual({ deleted: true });
    expect(heap.size).toBe(0);
  });

  it('changes nothing if finished early', () => {
    const heap = new Heap([7]);
    const run = start('pop', heap);
    run.next();
    expect(run.finish()).toEqual({ deleted: false });
    expect(heap.values()).toEqual([7]);
  });
});
