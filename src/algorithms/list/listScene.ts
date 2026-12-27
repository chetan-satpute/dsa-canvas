import type { Point } from '../../canvas/camera';
import { type Rect, unionRect } from '../../canvas/style/geometry';
import { LABEL_GAP } from '../../canvas/style/labels';
import { NODE_SIZE } from '../../canvas/style/nodes';
import { LIST_GAP } from '../../structures/LinkedList';
import {
  displayValue,
  labelExtent,
  nodeBounds,
  sceneBounds,
  type SceneEdge,
  type SceneNode,
} from '../../structures/scene';
import type { RunPicture } from '../run';
import type { ListStep } from './listStep';

/** Distance between neighbouring nodes' centres, as the list lays out. */
export const LIST_PITCH = NODE_SIZE.w + LIST_GAP;

/**
 * How far an unlinked node drops below the row: far enough for two labels
 * above it to clear the row's nodes.
 */
export const DROP = NODE_SIZE.h + labelExtent(2) + LABEL_GAP;

/**
 * Draws a list run's step for a list whose first node's top-left is at
 * `origin`:
 * - Nodes sit where LinkedList.layout() puts them, by column (a new head
 *   in the space left of the first), so a step of the unchanged list draws
 *   exactly like the list itself. Unlinked nodes drop below their place.
 * - Edges follow the step's next pointers, not the list's own.
 * - Above each node: `head` on the node the head points to, `tail` on the
 *   last node reached from it, then the code's pointers.
 */
export function renderListStep(step: ListStep, origin: Point): RunPicture {
  const tail = tailOf(step);
  const nodes: SceneNode[] = step.nodes.map((view) => {
    const own = [
      ...(view.id === step.head ? ['head'] : []),
      ...(view.id === tail ? ['tail'] : []),
    ];
    const pointers = step.pointers
      .filter((p) => p.id === view.id)
      .map((p) => p.name);
    return {
      id: view.id,
      center: {
        x: origin.x + NODE_SIZE.w / 2 + view.column * LIST_PITCH,
        y: origin.y + NODE_SIZE.h / 2 + (view.dropped ? DROP : 0),
      },
      value: displayValue(view.value),
      state: step.states[view.id] ?? 'default',
      above: [...new Set([...own, ...pointers])],
      below: [],
    };
  });
  const edges: SceneEdge[] = step.nodes.flatMap((view) =>
    view.next === null ? [] : [{ from: view.id, to: view.next }],
  );
  const scene = { nodes, edges };

  let focus: Rect | null = null;
  for (const node of nodes) {
    if (!step.focus.includes(node.id)) continue;
    const b = nodeBounds(node);
    focus = focus ? unionRect(focus, b) : b;
  }
  return { scene, focus: focus ?? sceneBounds(scene) };
}

/** The last node reached from the head along the step's next pointers. */
function tailOf(step: ListStep): string | null {
  const next = new Map(step.nodes.map((v) => [v.id, v.next]));
  const seen = new Set<string>();
  let tail: string | null = null;
  for (
    let id = step.head;
    id !== null && !seen.has(id);
    id = next.get(id) ?? null
  ) {
    seen.add(id);
    tail = id;
  }
  return tail;
}
