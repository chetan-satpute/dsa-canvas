import type { Point } from '../../canvas/camera';
import { type Rect, unionRect } from '../../canvas/style/geometry';
import { heapScene } from '../../structures/Heap';
import { nodeBounds, sceneBounds } from '../../structures/scene';
import type { RunPicture } from '../run';
import type { HeapStep } from './heapStep';

/**
 * Draws a heap run's step for a heap whose first cell's top-left is at
 * `origin`, exactly as the heap draws itself (same ids, places and labels),
 * with the step's states and pointers on both the array cell and the tree
 * node of each index. The focus takes in both views of the step's indexes,
 * or the whole heap when the step names none.
 */
export function renderHeapStep(step: HeapStep, origin: Point): RunPicture {
  const scene = heapScene(
    step.values.map((value, k) => ({
      value,
      state: step.states[k],
      pointers: step.pointers.filter((p) => p.index === k).map((p) => p.name),
    })),
    origin,
  );
  if (step.focus.length === 0) return { scene, focus: sceneBounds(scene) };

  const wanted = new Set(step.focus.flatMap((k) => [`cell-${k}`, `tree-${k}`]));
  let focus: Rect | null = null;
  for (const node of scene.nodes) {
    if (!wanted.has(node.id)) continue;
    const b = nodeBounds(node);
    focus = focus ? unionRect(focus, b) : b;
  }
  return { scene, focus };
}
