import type { Point } from '../canvas/camera';
import { type Rect, unionRect } from '../canvas/style/geometry';
import { LABEL_GAP, LABEL_LINE_HEIGHT } from '../canvas/style/labels';
import { ARRAY_GAP, NODE_SIZE } from '../canvas/style/nodes';
import {
  type Caption,
  captionRect,
  displayValue,
  nodeBounds,
  type SceneNode,
} from '../structures/scene';
import type { MergeSortStep, RunArray } from './mergeSort';
import type { RunPicture } from './run';

/** Distance between the rows of a run (top to top). */
export const RUN_ROW_PITCH = 144;
/** Extra space between neighbouring arrays in a row. */
export const SPLIT_GAP = 40;

const PITCH = NODE_SIZE.w + ARRAY_GAP;

/**
 * Where every array of merge sort's split tree starts, for `n` values, by
 * depth: `starts[d]` lists the offsets of the arrays d levels down, left to
 * right. Every array a run makes is one of these, whatever step it's at.
 */
export function splitStarts(n: number): number[][] {
  const starts: number[][] = [];
  const visit = (offset: number, size: number, depth: number) => {
    (starts[depth] ??= []).push(offset);
    if (size < 2) return;
    const middle = Math.floor(size / 2);
    visit(offset, middle, depth + 1);
    visit(offset + middle, size - middle, depth + 1);
  };
  visit(0, n, 0);
  return starts;
}

let cached: { n: number; starts: number[][] } | null = null;
const startsFor = (n: number) => {
  if (cached?.n !== n) cached = { n, starts: splitStarts(n) };
  return cached.starts;
};

export type { RunPicture } from './run';

/**
 * Draws a merge sort step for an array whose first cell's top-left is at
 * `origin`, with `capacity` slots:
 * - The array itself is the top row, laid out (and keyed) exactly as the
 *   array draws itself, spare slots included.
 * - Each half sits a row lower, under the values it came from. A row's
 *   arrays are spaced by their place in the full split tree (SPLIT_GAP
 *   between neighbours) and the row is centred under the array, so arrays
 *   never overlap, at any step.
 * - Cells show their index below and pointers above; each array's name
 *   hangs under its middle.
 */
export function renderMergeSortStep(
  step: MergeSortStep,
  origin: Point,
  capacity: number,
): RunPicture {
  const root = step.arrays[0];
  const starts = startsFor(root.values.length);
  const nodes: SceneNode[] = [];
  const captions: Caption[] = [];
  const parts = new Map<string, Rect | null>();

  for (const array of step.arrays) {
    const row = starts[array.depth] ?? [array.offset];
    const index = Math.max(0, row.indexOf(array.offset));
    const left =
      origin.x +
      array.offset * PITCH +
      SPLIT_GAP * index -
      (SPLIT_GAP * (row.length - 1)) / 2;
    const top = origin.y + array.depth * RUN_ROW_PITCH;
    const isRoot = array === root;
    const slots = isRoot
      ? Math.max(capacity, array.values.length)
      : array.values.length;

    let bounds: Rect | null = null;
    for (let k = 0; k < slots; k++) {
      const used = k < array.values.length;
      const node: SceneNode = {
        id: isRoot ? `cell-${k}` : `${array.id}#${k}`,
        center: {
          x: left + NODE_SIZE.w / 2 + k * PITCH,
          y: top + NODE_SIZE.h / 2,
        },
        value: used ? displayValue(array.values[k]) : null,
        state: used ? array.states[k] : 'empty',
        above: pointersAt(array, k),
        below: [String(k)],
      };
      nodes.push(node);
      const b = nodeBounds(node);
      bounds = bounds ? unionRect(bounds, b) : b;
    }

    const width = Math.max(0, array.values.length * PITCH - ARRAY_GAP);
    const caption: Caption = {
      text: array.name,
      at: {
        x: left + width / 2,
        // Under the index labels.
        y: top + NODE_SIZE.h + LABEL_GAP + LABEL_LINE_HEIGHT,
      },
    };
    captions.push(caption);
    const c = captionRect(caption);
    parts.set(array.id, bounds ? unionRect(bounds, c) : c);
  }

  let focus: Rect | null = null;
  for (const id of step.focus) {
    const part = parts.get(id);
    if (part) focus = focus ? unionRect(focus, part) : part;
  }
  return { scene: { nodes, edges: [], captions }, focus };
}

const pointersAt = (array: RunArray, k: number) =>
  array.pointers.filter((p) => p.index === k).map((p) => p.name);
