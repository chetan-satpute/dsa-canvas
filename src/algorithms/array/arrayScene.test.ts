import { describe, expect, it } from 'vitest';

import { containsPoint, type Rect } from '../../canvas/style/geometry';
import { LABEL_GAP } from '../../canvas/style/labels';
import { NODE_SIZE } from '../../canvas/style/nodes';
import { ArrayStructure } from '../../structures/ArrayStructure';
import {
  captionRect,
  nodeBounds,
  type SceneNode,
  type Value,
} from '../../structures/scene';
import { HELD_ROW_OFFSET, heldId, renderArrayStep } from './arrayScene';
import { binarySearchSteps } from './binarySearch';
import { bubbleSortSteps } from './bubbleSort';
import { insertionSortSteps } from './insertionSort';
import { linearSearchSteps } from './linearSearch';
import { quickSortSteps } from './quickSort';
import { selectionSortSteps } from './selectionSort';
import { type ArrayStep, arrayStep } from './steps';

const origin = { x: 100, y: -50 };

const GENERATORS: [
  string,
  (values: readonly Value[]) => Iterable<ArrayStep>,
][] = [
  ['linear search', (values) => linearSearchSteps(values, 3)],
  ['binary search', (values) => binarySearchSteps(values, 3)],
  ['bubble sort', bubbleSortSteps],
  ['selection sort', selectionSortSteps],
  ['insertion sort', insertionSortSteps],
  ['quick sort', quickSortSteps],
];

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const contains = (outer: Rect, inner: Rect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w + 1e-9 &&
  inner.y + inner.h <= outer.y + outer.h + 1e-9;

/** What the array draws for itself: everything but the run's extras. */
const own = ({ id, center, value, below }: SceneNode) => ({
  id,
  center,
  value,
  below,
});

const plain = (values: Value[]) =>
  arrayStep({ lines: [], message: '', values });

describe('renderArrayStep', () => {
  it('draws an untouched array exactly as it draws on its own', () => {
    const values = [4, null, 3];
    const array = new ArrayStructure(values, { capacity: 5, origin });
    const { scene } = renderArrayStep(plain(values), origin, 5);
    expect(scene.nodes).toEqual(array.layout().nodes);
    expect(scene.edges).toEqual([]);
  });

  it('keeps every cell where the array draws it, at every step', () => {
    for (const [name, steps] of GENERATORS) {
      const values = [1, 3, 5, 7];
      const array = new ArrayStructure(values, { capacity: 6, origin });
      const expected = array.layout().nodes.map(own);
      for (const step of steps(values)) {
        const cells = renderArrayStep(step, origin, 6)
          .scene.nodes.filter((n) => n.id.startsWith('cell-'))
          .map(own);
        expect(
          cells.map(({ id, center, below }) => ({ id, center, below })),
          name,
        ).toEqual(
          expected.map(({ id, center, below }) => ({ id, center, below })),
        );
      }
    }
  });

  it('draws spare slots empty, with no value or pointers', () => {
    const step = arrayStep({
      lines: [],
      message: '',
      values: [1, 2],
      states: ['visited', 'active'],
      pointers: [{ name: 'index', index: 1 }],
    });
    const { nodes } = renderArrayStep(step, origin, 4).scene;
    expect(nodes.map((n) => n.state)).toEqual([
      'visited',
      'active',
      'empty',
      'empty',
    ]);
    expect(nodes[3]).toMatchObject({ value: null, above: [], below: ['3'] });
  });

  it('shows pointers above their cells, stacked in order', () => {
    const step = arrayStep({
      lines: [],
      message: '',
      values: [1, 2, 3],
      pointers: [
        { name: 'low', index: 0 },
        { name: 'middle', index: 0 },
        { name: 'high', index: 2 },
        { name: 'past', index: 3 },
      ],
    });
    const { nodes } = renderArrayStep(step, origin, 3).scene;
    expect(nodes.map((n) => n.above)).toEqual([
      ['low', 'middle'],
      [],
      ['high'],
    ]);
  });

  it('draws a held value a row below, under its column, named beneath', () => {
    const step = arrayStep({
      lines: [],
      message: '',
      values: [1, 2, 3],
      held: { name: 'current', value: 7, column: 2, state: 'comparing' },
    });
    const { scene } = renderArrayStep(step, origin, 3);
    const held = scene.nodes.find((n) => n.id === heldId('current'))!;
    const cell = scene.nodes.find((n) => n.id === 'cell-2')!;
    expect(held).toMatchObject({
      value: '7',
      state: 'comparing',
      above: [],
      below: [],
    });
    expect(held.center.x).toBe(cell.center.x);
    expect(held.center.y).toBe(cell.center.y + HELD_ROW_OFFSET);
    expect(scene.captions).toEqual([
      {
        text: 'current',
        at: {
          x: cell.center.x,
          y: origin.y + HELD_ROW_OFFSET + NODE_SIZE.h + LABEL_GAP,
        },
      },
    ]);
  });

  it('never overlaps nodes, labels or captions, at any step, for many sizes', () => {
    for (const [name, steps] of GENERATORS) {
      for (let n = 1; n <= 8; n++) {
        const values = Array.from({ length: n }, (_, k) => (k * 5) % n);
        const input = name === 'binary search' ? [...values].sort() : values;
        for (const step of steps(input)) {
          const { scene } = renderArrayStep(step, origin, n + 2);
          const rects = [
            ...scene.nodes.map(nodeBounds),
            ...(scene.captions ?? []).map(captionRect),
          ];
          for (let a = 0; a < rects.length; a++)
            for (let b = a + 1; b < rects.length; b++)
              expect(overlaps(rects[a], rects[b]), `${name} n=${n}`).toBe(
                false,
              );
        }
      }
    }
  });

  it('gives every node its own id', () => {
    for (const [, steps] of GENERATORS) {
      for (const step of steps([5, 3, 8, 1, 9, 2])) {
        const ids = renderArrayStep(step, origin, 8).scene.nodes.map(
          (n) => n.id,
        );
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it('frames the whole array and its held value', () => {
    for (const [name, steps] of GENERATORS) {
      for (const step of steps([6, 2, 7, 3, 1])) {
        const { scene, focus } = renderArrayStep(step, origin, 7);
        expect(focus, name).not.toBeNull();
        for (const node of scene.nodes)
          expect(contains(focus!, nodeBounds(node)), node.id).toBe(true);
        for (const caption of scene.captions ?? [])
          expect(contains(focus!, captionRect(caption))).toBe(true);
      }
    }
  });

  it('keeps room for the held row in focus when asked, so the view stays put', () => {
    const steps = [...insertionSortSteps([3, 1, 2])];
    const focuses = steps.map(
      (step) => renderArrayStep(step, origin, 3, { heldRow: true }).focus,
    );
    // Pointer labels come and go above; the bottom and sides stay put.
    const edges = focuses.map((f) => [f!.x, f!.w, f!.y + f!.h].join());
    expect(new Set(edges).size).toBe(1);
    // Without it, a step that holds nothing frames only the array.
    const bare = renderArrayStep(steps[0], origin, 3).focus!;
    expect(bare.y + bare.h).toBeLessThan(origin.y + HELD_ROW_OFFSET);
  });

  it('follows the array when it moves', () => {
    const step = [...quickSortSteps([2, 1])][2];
    const before = renderArrayStep(step, { x: 0, y: 0 }, 2);
    const after = renderArrayStep(step, { x: 50, y: 20 }, 2);
    before.scene.nodes.forEach((node, k) => {
      expect(after.scene.nodes[k].center).toEqual({
        x: node.center.x + 50,
        y: node.center.y + 20,
      });
    });
    expect(containsPoint(after.focus!, after.scene.nodes[0].center)).toBe(true);
    expect(after.focus!.x).toBe(before.focus!.x + 50);
  });

  it('handles an array with no slots at all', () => {
    const { scene, focus } = renderArrayStep(plain([]), origin, 0);
    expect(scene.nodes).toEqual([]);
    expect(focus).toBeNull();
  });
});
