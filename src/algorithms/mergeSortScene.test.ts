import { describe, expect, it } from 'vitest';

import { containsPoint, type Rect } from '../canvas/style/geometry';
import { ArrayStructure } from '../structures/ArrayStructure';
import { nodeRect, type Value } from '../structures/scene';
import { type MergeSortStep, mergeSortSteps } from './mergeSort';
import {
  renderMergeSortStep,
  RUN_ROW_PITCH,
  SPLIT_GAP,
  splitStarts,
} from './mergeSortScene';

const steps = (values: readonly Value[]) => [...mergeSortSteps(values)];
const origin = { x: 100, y: -50 };

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('splitStarts', () => {
  it('lists where each level of the split tree starts', () => {
    expect(splitStarts(8)).toEqual([
      [0],
      [0, 4],
      [0, 2, 4, 6],
      [0, 1, 2, 3, 4, 5, 6, 7],
    ]);
  });

  it('handles uneven halves and tiny arrays', () => {
    expect(splitStarts(5)).toEqual([[0], [0, 2], [0, 1, 2, 3], [3, 4]]);
    expect(splitStarts(1)).toEqual([[0]]);
    expect(splitStarts(0)).toEqual([[0]]);
  });
});

describe('renderMergeSortStep', () => {
  it('draws the array itself exactly as it draws on its own', () => {
    const values = [4, 1, 3];
    const array = new ArrayStructure(values, { capacity: 5, origin });
    const own = array.layout().nodes;
    const { scene } = renderMergeSortStep(steps(values)[0], origin, 5);
    const top = scene.nodes.filter((n) => n.id.startsWith('cell-'));
    expect(
      top.map(({ id, center, value, state, below }) => ({
        id,
        center,
        value,
        state,
        below,
      })),
    ).toEqual(
      own.map(({ id, center, value, state, below }) => ({
        id,
        center,
        value,
        state,
        below,
      })),
    );
  });

  it('puts each half a row lower', () => {
    const all = steps([4, 9, 2, 6]);
    const withHalves = all.find((s) => s.arrays.length === 3)!;
    const { scene } = renderMergeSortStep(withHalves, origin, 4);
    const rowY = (prefix: string) =>
      scene.nodes.find((n) => n.id.startsWith(prefix))!.center.y;
    expect(rowY('array.L#')).toBe(rowY('cell-') + RUN_ROW_PITCH);
    expect(rowY('array.R#')).toBe(rowY('cell-') + RUN_ROW_PITCH);
  });

  it('spaces neighbouring halves apart and centres the row', () => {
    const all = steps([4, 9, 2, 6]);
    const step = all.find((s) => s.arrays.length === 3)!;
    const { scene } = renderMergeSortStep(step, origin, 4);
    const x = (id: string) => scene.nodes.find((n) => n.id === id)!.center.x;
    const pitch = x('cell-1') - x('cell-0');
    // Two arrays in the row: each moves half a gap out from under its values.
    expect(x('array.L#0')).toBe(x('cell-0') - SPLIT_GAP / 2);
    expect(x('array.R#0')).toBe(x('cell-2') + SPLIT_GAP / 2);
    expect(x('array.R#0') - x('array.L#1')).toBe(pitch + SPLIT_GAP);
  });

  it('never overlaps nodes, at any step, for many sizes', () => {
    for (let n = 1; n <= 17; n++) {
      const values = Array.from({ length: n }, (_, i) => (i * 5) % n);
      for (const step of steps(values)) {
        const rects = renderMergeSortStep(step, origin, n).scene.nodes.map(
          nodeRect,
        );
        // Rows are RUN_ROW_PITCH apart, far more than a node is tall, so
        // only nodes in the same row could overlap: check each row's
        // neighbours, left to right.
        const rows = new Map<number, Rect[]>();
        for (const r of rects) rows.set(r.y, [...(rows.get(r.y) ?? []), r]);
        for (const row of rows.values()) {
          row.sort((a, b) => a.x - b.x);
          for (let k = 1; k < row.length; k++)
            expect(overlaps(row[k - 1], row[k]), `n=${n}`).toBe(false);
        }
      }
    }
  });

  it('gives every node its own id', () => {
    for (const step of steps([5, 3, 8, 1, 9, 2])) {
      const ids = renderMergeSortStep(step, origin, 8).scene.nodes.map(
        (n) => n.id,
      );
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('shows pointers above their cells and indexes below', () => {
    const step = steps([2, 1]).find((s) => /^Compare/.test(s.message))!;
    const { scene } = renderMergeSortStep(step, origin, 2);
    const byId = new Map(scene.nodes.map((n) => [n.id, n]));
    expect(byId.get('array.L#0')!.above).toEqual(['leftIndex']);
    expect(byId.get('array.R#0')!.above).toEqual(['rightIndex']);
    expect(byId.get('cell-0')!.above).toEqual(['arrayIndex']);
    expect(byId.get('array.R#0')!.below).toEqual(['0']);
  });

  it('names every array under its middle', () => {
    const step = steps([4, 9, 2, 6]).find((s) => s.arrays.length === 3)!;
    const { scene } = renderMergeSortStep(step, origin, 6);
    expect(scene.captions!.map((c) => c.text)).toEqual([
      'array',
      'left',
      'right',
    ]);
    const x = (id: string) => scene.nodes.find((n) => n.id === id)!.center.x;
    // The array's name centres on its values, not its spare slots.
    expect(scene.captions![0].at.x).toBe((x('cell-0') + x('cell-3')) / 2);
    expect(scene.captions![1].at.x).toBe((x('array.L#0') + x('array.L#1')) / 2);
  });

  it('frames the arrays the step is about', () => {
    for (const step of steps([6, 2, 7, 3, 1])) {
      const { scene, focus } = renderMergeSortStep(step, origin, 5);
      expect(focus).not.toBeNull();
      const focused = (s: MergeSortStep) => new Set(s.focus);
      for (const node of scene.nodes) {
        const arrayId = node.id.startsWith('cell-')
          ? 'array'
          : node.id.slice(0, node.id.indexOf('#'));
        if (!focused(step).has(arrayId)) continue;
        if (node.id.startsWith('cell-') && node.value === null) continue;
        expect(containsPoint(focus!, node.center)).toBe(true);
      }
    }
  });
});
