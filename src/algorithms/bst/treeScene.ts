import type { Point } from '../../canvas/camera';
import { type Rect, unionRect } from '../../canvas/style/geometry';
import { layoutTree } from '../../structures/BinarySearchTree';
import { nodeBounds, type SceneEdge } from '../../structures/scene';
import type { RunPicture } from '../run';
import type { TreeStep } from './treeSteps';

/**
 * Draws a tree step for a tree whose top-left is at `origin`:
 * - Nodes are placed by the step's `shape`, laid out exactly as the tree
 *   lays itself out (same ids, positions and `root` label), so an
 *   unchanged tree draws as it always does.
 * - Edges follow the step's `links`, so a link the code changes shows at
 *   once, even before the nodes move.
 * - States come from the step, and pointers stack above their node after
 *   `root`, in the order the code declares them.
 *
 * The focus frames the step's focus nodes, labels included, or is null if
 * none of them is drawn.
 */
export function renderTreeStep(step: TreeStep, origin: Point): RunPicture {
  const scene = layoutTree(step.shape, origin, (id, isRoot) => ({
    state: step.states[id] ?? 'default',
    above: [
      ...new Set([
        ...(isRoot ? ['root'] : []),
        ...step.pointers.filter((p) => p.id === id).map((p) => p.name),
      ]),
    ],
  }));

  // Edges in the layout's own order: each node's left link, then its right.
  const drawn = new Set(scene.nodes.map((node) => node.id));
  const links = new Map(step.links.map((node) => [node.id, node]));
  const edges: SceneEdge[] = [];
  for (const { id } of scene.nodes) {
    const node = links.get(id);
    if (!node) continue;
    for (const child of [node.leftId, node.rightId])
      if (child !== null && drawn.has(child))
        edges.push({ from: id, to: child });
  }

  const focused = new Set(step.focus);
  let focus: Rect | null = null;
  for (const node of scene.nodes) {
    if (!focused.has(node.id)) continue;
    const b = nodeBounds(node);
    focus = focus ? unionRect(focus, b) : b;
  }
  return { scene: { nodes: scene.nodes, edges }, focus };
}
