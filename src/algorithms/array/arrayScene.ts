import type { Point } from '../../canvas/camera';
import { type Rect, unionRect } from '../../canvas/style/geometry';
import { LABEL_GAP, LABEL_LINE_HEIGHT } from '../../canvas/style/labels';
import { ARRAY_GAP, NODE_SIZE } from '../../canvas/style/nodes';
import {
  type Caption,
  captionRect,
  displayValue,
  nodeBounds,
  type SceneNode,
} from '../../structures/scene';
import type { RunPicture } from '../run';
import type { ArrayStep } from './steps';

const PITCH = NODE_SIZE.w + ARRAY_GAP;

/**
 * From the top of the array to the top of the held-value row: clear of the
 * index labels under the array, with room to spare.
 */
export const HELD_ROW_OFFSET = 112;

/** The id of a held value's cell. */
export const heldId = (name: string): string => `held-${name}`;

export type RenderOptions = {
  /**
   * Keep room for a held-value row in focus even on steps without one, so
   * the view doesn't bob as the value comes and goes. Defaults to whether
   * this step holds a value.
   */
  heldRow?: boolean;
};

/**
 * Draws an array algorithm's step for an array whose first cell's top-left
 * is at `origin`, with `capacity` slots:
 * - The array is laid out (and keyed) exactly as it draws itself: `cell-k`
 *   ids, the same positions, index labels below, spare slots `empty`. On
 *   top go the step's states and its pointers, above their cells.
 * - A held value (insertion sort's `current`, quick sort's `pivot`) is its
 *   own cell a row below, under its column, named by a caption beneath it.
 * Focus is the whole array, plus the held row.
 */
export function renderArrayStep(
  step: ArrayStep,
  origin: Point,
  capacity: number,
  { heldRow = step.held !== null }: RenderOptions = {},
): RunPicture {
  const size = step.values.length;
  const slots = Math.max(capacity, size);
  const nodes: SceneNode[] = [];
  const captions: Caption[] = [];
  let focus: Rect | null = null;
  const include = (rect: Rect) => {
    focus = focus ? unionRect(focus, rect) : rect;
  };

  for (let k = 0; k < slots; k++) {
    const used = k < size;
    const node: SceneNode = {
      id: `cell-${k}`,
      center: {
        x: origin.x + NODE_SIZE.w / 2 + k * PITCH,
        y: origin.y + NODE_SIZE.h / 2,
      },
      value: used ? displayValue(step.values[k]) : null,
      state: used ? step.states[k] : 'empty',
      above: step.pointers.filter((p) => p.index === k).map((p) => p.name),
      below: [String(k)],
    };
    nodes.push(node);
    include(nodeBounds(node));
  }

  const rowTop = origin.y + HELD_ROW_OFFSET;
  const captionY = rowTop + NODE_SIZE.h + LABEL_GAP;
  const { held } = step;
  if (held) {
    const x = origin.x + NODE_SIZE.w / 2 + held.column * PITCH;
    const node: SceneNode = {
      id: heldId(held.name),
      center: { x, y: rowTop + NODE_SIZE.h / 2 },
      value: displayValue(held.value),
      state: held.state,
      above: [],
      below: [],
    };
    const caption: Caption = { text: held.name, at: { x, y: captionY } };
    nodes.push(node);
    captions.push(caption);
    include(nodeBounds(node));
    include(captionRect(caption));
  } else if (heldRow) {
    include({
      x: origin.x,
      y: rowTop,
      w: NODE_SIZE.w,
      h: captionY + LABEL_LINE_HEIGHT - rowTop,
    });
  }

  return { scene: { nodes, edges: [], captions }, focus };
}
