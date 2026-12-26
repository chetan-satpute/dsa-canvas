import { drawEdge } from './style/edges';
import { type Rect, rectAt } from './style/geometry';
import { drawLabels } from './style/labels';
import { ARRAY_GAP, drawNode, NODE_SIZE, type NodeState } from './style/nodes';
import type { Palette } from './style/palette';

/**
 * A placeholder scene showing the chosen styles (an array with spare
 * capacity, a linked list and a binary tree) until real data structures are
 * drawn.
 */
type SampleNode = {
  x: number;
  y: number;
  value: string | null;
  state: NodeState;
  /** Labels above the node, nearest first. */
  above?: string[];
  /** Labels below the node, nearest first. */
  below?: string[];
};

const node = (n: SampleNode): Rect =>
  rectAt({ x: n.x, y: n.y }, NODE_SIZE.w, NODE_SIZE.h);

const ARRAY_CAPACITY = 8;
/** Left edge of the array, so the whole row is centered on the origin. */
const ARRAY_LEFT =
  -(ARRAY_CAPACITY * NODE_SIZE.w + (ARRAY_CAPACITY - 1) * ARRAY_GAP) / 2;

/** An array of capacity 8 holding 5 items, one of them missing. */
const ARRAY: SampleNode[] = [
  ['4', 'visited'],
  ['9', 'visited'],
  [null, 'default'],
  ['2', 'active'],
  ['6', 'default'],
  [null, 'empty'],
  [null, 'empty'],
  [null, 'empty'],
].map(([value, state], i) => ({
  x: ARRAY_LEFT + NODE_SIZE.w / 2 + i * (NODE_SIZE.w + ARRAY_GAP),
  y: -400,
  value,
  state: state as NodeState,
  below: [String(i)],
  // Two pointers on one cell stack: `i` nearest, `j` above it.
  above: i === 3 ? ['i', 'j'] : i === 5 ? ['size'] : undefined,
}));

const LIST: SampleNode[] = [
  {
    x: -320,
    y: -200,
    value: '3',
    state: 'visited',
    above: ['head'],
    below: ['0'],
  },
  { x: -160, y: -200, value: '8', state: 'visited', below: ['1'] },
  { x: 0, y: -200, value: '5', state: 'active', above: ['curr'], below: ['2'] },
  { x: 160, y: -200, value: '12', state: 'comparing', below: ['3'] },
  {
    x: 320,
    y: -200,
    value: '7',
    state: 'removed',
    above: ['tail'],
    below: ['4'],
  },
];

const TREE: SampleNode[] = [
  { x: 0, y: 0, value: '50', state: 'visited', above: ['root'] },
  { x: -200, y: 120, value: '30', state: 'default' },
  { x: 200, y: 120, value: '70', state: 'active' },
  { x: -300, y: 240, value: '20', state: 'default', below: ['min'] },
  { x: -100, y: 240, value: '40', state: 'default' },
  { x: 100, y: 240, value: '60', state: 'comparing' },
  { x: 300, y: 240, value: '80', state: 'default', below: ['max'] },
];

/** Parent → child, as indexes into TREE. */
const TREE_EDGES: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 3],
  [1, 4],
  [2, 5],
  [2, 6],
];

export function drawSampleScene(ctx: CanvasRenderingContext2D, p: Palette) {
  ctx.save();
  for (let i = 0; i < LIST.length - 1; i++) {
    drawEdge(ctx, node(LIST[i]), node(LIST[i + 1]), p);
  }
  for (const [from, to] of TREE_EDGES) {
    drawEdge(ctx, node(TREE[from]), node(TREE[to]), p);
  }
  for (const n of [...ARRAY, ...LIST, ...TREE]) {
    const r = node(n);
    drawNode(ctx, r, n.value, n.state, p);
    if (n.above) drawLabels(ctx, r, n.above, 'above', p);
    if (n.below) drawLabels(ctx, r, n.below, 'below', p);
  }
  ctx.restore();
}
