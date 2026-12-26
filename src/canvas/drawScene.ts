import type { Scene } from '../structures/scene';
import { nodeRect } from '../structures/scene';
import { drawEdge } from './style/edges';
import { drawLabels } from './style/labels';
import { drawNode } from './style/nodes';
import type { Palette } from './style/palette';

/**
 * Draws a structure's scene: edges first (so nodes sit on top of them), then
 * each node with its labels. Edges naming a node that isn't in the scene are
 * skipped.
 */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  p: Palette,
) {
  const rects = new Map(scene.nodes.map((n) => [n.id, nodeRect(n)]));
  for (const edge of scene.edges) {
    const from = rects.get(edge.from);
    const to = rects.get(edge.to);
    if (from && to) drawEdge(ctx, from, to, p);
  }
  for (const node of scene.nodes) {
    const r = nodeRect(node);
    drawNode(ctx, r, node.value, node.state, p);
    drawLabels(ctx, r, node.above, 'above', p);
    drawLabels(ctx, r, node.below, 'below', p);
  }
}
