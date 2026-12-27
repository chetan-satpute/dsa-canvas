import { describe, expect, it } from 'vitest';

import { ArrayStructure } from '../structures/ArrayStructure';
import { ALGORITHMS } from '../structures/capabilities';
import { STRUCTURE_CATALOG } from '../structures/catalog';
import { type AlgorithmRun, programFor, PROGRAMS } from './programs';

const kinds = STRUCTURE_CATALOG.map((e) => e.kind);

/**
 * The longest line that fits a 360px-wide phone without scrolling: 328px of
 * panel (the window less 2 × 8px of margin and 2 × 8px of padding), less
 * the code block's border and padding (2px and 2 × 10px), at 13px Ubuntu
 * Mono (6.5px a character). Narrower panels scroll sideways.
 */
const MAX_LINE = 47;

describe('PROGRAMS', () => {
  it('has a program for exactly the algorithms marked ready', () => {
    for (const kind of kinds) {
      for (const algorithm of ALGORITHMS[kind]) {
        expect(
          programFor(kind, algorithm.id) !== null,
          `${kind} ${algorithm.id}`,
        ).toBe(algorithm.ready === true);
      }
      // …and nothing that isn't in the list at all.
      for (const id of Object.keys(PROGRAMS[kind] ?? {})) {
        expect(ALGORITHMS[kind].some((a) => a.id === id)).toBe(true);
      }
    }
  });

  it('writes code beginners can read: no one-letter names', () => {
    for (const kind of kinds) {
      for (const [id, program] of Object.entries(PROGRAMS[kind] ?? {})) {
        const code = program.code.join('\n');
        expect(code.match(/\b[a-zA-Z_$]\b/g), id).toBeNull();
      }
    }
  });

  it('sums each algorithm up in a line or two', () => {
    for (const kind of kinds) {
      for (const [id, program] of Object.entries(PROGRAMS[kind] ?? {})) {
        expect(program.summary, id).not.toBe('');
        expect(program.summary.length, id).toBeLessThanOrEqual(140);
      }
    }
  });

  it('writes code that fits a phone-width sidebar', () => {
    for (const kind of kinds) {
      for (const [id, program] of Object.entries(PROGRAMS[kind] ?? {})) {
        expect(program.code.length, id).toBeGreaterThan(0);
        for (const line of program.code) {
          expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(MAX_LINE);
          expect(line).not.toMatch(/\t|\s$/);
        }
        expect(program.inputs).not.toBe('');
      }
    }
  });
});

describe('programFor', () => {
  it('finds merge sort for arrays only', () => {
    expect(programFor('array', 'merge-sort')?.code[0]).toMatch(/mergeSort/);
    expect(programFor('list', 'merge-sort')).toBeNull();
    expect(programFor('array', 'nope')).toBeNull();
  });
});

describe('merge sort runs', () => {
  const start = (array: ArrayStructure) => {
    const started = programFor('array', 'merge-sort')!.start(array, {});
    if (!started.ok) throw new Error(started.error);
    return started.run;
  };
  const toEnd = (run: AlgorithmRun) => {
    let step = run.next();
    while (!step.last) step = run.next();
    return step;
  };
  const values = (a: ArrayStructure) =>
    Array.from({ length: a.size }, (_, i) => a.get(i));

  it('steps through to a last step, without touching the array', () => {
    const array = new ArrayStructure([3, 1, 2], { capacity: 5 });
    const run = start(array);
    const first = run.next();
    expect(first.last).toBe(false);
    expect(first.lines.length).toBeGreaterThan(0);
    expect(first.calls).toEqual(['mergeSort(array=[3, 1, 2])']);
    const last = toEnd(run);
    expect(last).toMatchObject({ last: true, lines: [] });
    expect(values(array)).toEqual([3, 1, 2]);
  });

  it('keeps giving the last step once there', () => {
    const run = start(new ArrayStructure([2, 1]));
    const last = toEnd(run);
    expect(run.next().message).toBe(last.message);
  });

  it('sorts the array on finish, keeping its capacity', () => {
    const array = new ArrayStructure([3, 1, 2], { capacity: 5 });
    const run = start(array);
    toEnd(run);
    expect(run.finish()).toEqual({ deleted: false });
    expect(values(array)).toEqual([1, 2, 3]);
    expect(array.capacity).toBe(5);
  });

  it('changes nothing if finished early', () => {
    const array = new ArrayStructure([3, 1, 2]);
    const run = start(array);
    run.next();
    run.finish();
    expect(values(array)).toEqual([3, 1, 2]);
  });

  it('draws each step where the array is now', () => {
    const array = new ArrayStructure([2, 1], { origin: { x: 0, y: 0 } });
    const step = start(array).next();
    const before = step.picture().scene.nodes[0].center;
    array.origin = { x: 50, y: 20 };
    const after = step.picture().scene.nodes[0].center;
    expect(after).toEqual({ x: before.x + 50, y: before.y + 20 });
  });
});
