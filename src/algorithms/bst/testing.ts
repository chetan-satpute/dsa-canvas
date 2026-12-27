/**
 * Helpers for the tree algorithm tests (only tests import this).
 */
import {
  BinarySearchTree,
  type BstShape,
} from '../../structures/BinarySearchTree';
import type { TreeStep } from './treeSteps';

/** Every step a generator yields, and what it returned. */
export function collect<R>(steps: Generator<TreeStep, R>) {
  const all: TreeStep[] = [];
  const frozen: string[] = [];
  for (;;) {
    const next = steps.next();
    if (next.done) return { steps: all, result: next.value, frozen };
    all.push(next.value);
    // What each step was when it was made, to check later steps leave it.
    frozen.push(JSON.stringify(next.value));
  }
}

/** A deterministic pseudo-random sequence in [0, 1), so failures repeat. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
}

/** Trees of many shapes: random ones (with repeats), chains and tiny ones. */
export function sampleTrees(): number[][] {
  const random = seeded(11);
  const randoms = Array.from({ length: 30 }, (_, i) =>
    Array.from({ length: 1 + (i % 12) }, () => Math.floor(random() * 40)),
  );
  return [
    [50],
    [50, 30, 70, 20, 40, 60, 80],
    [50, 30, 70, 60, 80, 65],
    [1, 2, 3, 4, 5],
    [5, 4, 3, 2, 1],
    [10, 5, 15, 12, 17, 11, 13, 14],
    ...randoms,
  ];
}

/**
 * A shape written out as `50(30,70(-,80))`: each node's value, then its
 * left and right subtrees (`-` for none). Follows links from the root.
 */
export function shapeText(shape: BstShape): string {
  const byId = new Map(shape.nodes.map((node) => [node.id, node]));
  const walk = (id: string | null): string => {
    if (id === null) return '-';
    const node = byId.get(id)!;
    if (node.leftId === null && node.rightId === null)
      return String(node.value);
    return `${node.value}(${walk(node.leftId)},${walk(node.rightId)})`;
  };
  return shape.rootId === null ? '' : walk(shape.rootId);
}

/** The values on the way from the root to `target` (or where it'd be). */
export function pathTo(values: readonly number[], target: number): number[] {
  const tree = new BinarySearchTree(values).snapshot();
  const byId = new Map(tree.nodes.map((node) => [node.id, node]));
  const path: number[] = [];
  let id = tree.rootId;
  while (id !== null) {
    const node = byId.get(id)!;
    path.push(node.value);
    if (node.value === target) break;
    id = target < node.value ? node.leftId : node.rightId;
  }
  return path;
}

/** How many steps point at the statement starting on `line`. */
export const countAt = (steps: readonly TreeStep[], line: number) =>
  steps.filter((step) => step.line === line).length;

/** Every step points at real, non-blank code lines; the last at none. */
export function checkLines(
  steps: readonly TreeStep[],
  code: readonly string[],
) {
  const problems: string[] = [];
  steps.forEach((step, k) => {
    const last = k === steps.length - 1;
    if (last !== (step.line === null))
      problems.push(`step ${k}: line ${step.line}`);
    if (step.line !== (step.lines[0] ?? null))
      problems.push(`step ${k}: line is not its first line`);
    for (const line of step.lines)
      if (!code[line - 1]?.trim()) problems.push(`step ${k}: blank ${line}`);
  });
  return problems;
}
