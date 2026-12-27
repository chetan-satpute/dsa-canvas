import { describe, expect, it } from 'vitest';

import { containsPoint, type Rect } from '../../canvas/style/geometry';
import { BinarySearchTree } from '../../structures/BinarySearchTree';
import { nodeRect, type Scene } from '../../structures/scene';
import { insertLineOf, insertSteps } from './insert';
import { removeLineOf, removeSteps } from './remove';
import { searchSteps } from './search';
import { collect, sampleTrees } from './testing';
import { renderTreeStep } from './treeScene';
import type { TreeStep } from './treeSteps';

const origin = { x: 100, y: -50 };

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Every step of every algorithm, on many trees. */
function* everyStep(): Generator<TreeStep> {
  for (const values of sampleTrees()) {
    const tree = new BinarySearchTree(values, { origin });
    const runs: Generator<TreeStep, unknown>[] = [
      ...[values[0], -1].map((v) => searchSteps(tree.snapshot(), v)),
      ...[values[values.length - 1], 1000, 20.5].map((v) =>
        insertSteps(tree.snapshot(), v),
      ),
      ...[...new Set(values), -1].map((v) => removeSteps(tree.snapshot(), v)),
    ];
    for (const run of runs) yield* collect(run).steps;
  }
}

/** A scene without the run's extras: no states, only the `root` label. */
const plain = (scene: Scene): Scene => ({
  nodes: scene.nodes.map((n) => ({
    ...n,
    state: 'default',
    above: n.above.filter((label) => label === 'root'),
  })),
  edges: scene.edges,
});

describe('renderTreeStep', () => {
  it('draws the unchanged tree exactly as the tree draws itself', () => {
    for (const values of sampleTrees()) {
      const tree = new BinarySearchTree(values, { origin });
      for (const run of [
        searchSteps(tree.snapshot(), values[0]),
        insertSteps(tree.snapshot(), 1000),
        removeSteps(tree.snapshot(), values[0]),
      ]) {
        const first = run.next().value as TreeStep;
        const { scene } = renderTreeStep(first, origin);
        expect(plain(scene)).toEqual(tree.layout());
        // On top: the root holds `current` too.
        expect(scene.nodes.find((n) => n.above[0] === 'root')!.above).toEqual([
          'root',
          'current',
        ]);
      }
    }
  });

  it('ends drawing exactly what the tree draws once changed', () => {
    for (const values of sampleTrees()) {
      for (const value of [...new Set(values), 1000, 20.5]) {
        const tree = new BinarySearchTree(values, { origin });
        const snapshot = tree.snapshot();
        const ins = collect(insertSteps(snapshot, value)).steps;
        const insDone = renderTreeStep(ins[ins.length - 1], origin).scene;
        const copy = new BinarySearchTree(values, { origin });
        copy.insert(value);
        expect(plain(insDone)).toEqual(copy.layout());

        if (!values.includes(value)) continue;
        const rem = collect(removeSteps(snapshot, value)).steps;
        const remDone = renderTreeStep(rem[rem.length - 1], origin).scene;
        tree.remove(value);
        // Nothing is left marked once a removal is done.
        expect(remDone).toEqual(tree.layout());
      }
    }
  });

  it('never overlaps nodes, and gives each its own id, at any step', () => {
    for (const step of everyStep()) {
      const { nodes } = renderTreeStep(step, origin).scene;
      const ids = nodes.map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
      const rects = nodes.map(nodeRect);
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++)
          expect(overlaps(rects[i], rects[j])).toBe(false);
    }
  });

  it('only draws edges between nodes it draws', () => {
    for (const step of everyStep()) {
      const { nodes, edges } = renderTreeStep(step, origin).scene;
      const ids = new Set(nodes.map((n) => n.id));
      for (const edge of edges) {
        expect(ids.has(edge.from) && ids.has(edge.to)).toBe(true);
        expect(edge.from).not.toBe(edge.to);
      }
    }
  });

  it('frames the nodes the step is about', () => {
    for (const step of everyStep()) {
      const { scene, focus } = renderTreeStep(step, origin);
      const focused = scene.nodes.filter((n) => step.focus.includes(n.id));
      if (focused.length === 0) {
        expect(focus).toBeNull();
        continue;
      }
      for (const node of focused)
        expect(containsPoint(focus!, node.center)).toBe(true);
    }
  });

  it('follows the tree when it moves', () => {
    const tree = new BinarySearchTree([50, 30, 70]);
    const step = searchSteps(tree.snapshot(), 30).next().value as TreeStep;
    const before = renderTreeStep(step, { x: 0, y: 0 });
    const after = renderTreeStep(step, { x: 40, y: 10 });
    expect(after.scene.nodes[0].center).toEqual({
      x: before.scene.nodes[0].center.x + 40,
      y: before.scene.nodes[0].center.y + 10,
    });
    expect(after.focus!.x).toBe(before.focus!.x + 40);
  });

  it('draws the new node before its edge, and the edge once linked', () => {
    const tree = new BinarySearchTree([50, 30, 70], { origin });
    const id = tree.snapshot().nextId;
    const steps = collect(insertSteps(tree.snapshot(), 60)).steps;
    const draw = (label: Parameters<typeof insertLineOf>[0]) =>
      renderTreeStep(
        steps.find((s) => s.line === insertLineOf(label))!,
        origin,
      ).scene;
    const made = draw('create');
    expect(made.nodes.find((n) => n.id === id)).toMatchObject({
      value: '60',
      state: 'active',
      above: ['newNode'],
    });
    expect(made.edges.some((e) => e.to === id)).toBe(false);
    expect(draw('link-left').edges.filter((e) => e.to === id)).toHaveLength(1);
  });

  it('shows changed links before nodes move, then lays out afresh', () => {
    const tree = new BinarySearchTree([50, 30, 70, 60, 80], { origin });
    const ids = new Map(tree.snapshot().nodes.map((n) => [n.value, n.id]));
    const steps = collect(removeSteps(tree.snapshot(), 70)).steps;
    const draw = (label: Parameters<typeof removeLineOf>[0]) =>
      renderTreeStep(
        steps.find((s) => s.line === removeLineOf(label))!,
        origin,
      ).scene;
    const start = renderTreeStep(steps[0], origin).scene;
    const linked = draw('link-right');
    // 50 now links to 80; 70 is still drawn, dashed, where it was.
    expect(linked.edges).toContainEqual({ from: ids.get(50), to: ids.get(80) });
    expect(linked.edges).not.toContainEqual({
      from: ids.get(50),
      to: ids.get(70),
    });
    expect(linked.nodes.map((n) => n.center)).toEqual(
      start.nodes.map((n) => n.center),
    );
    expect(linked.nodes.find((n) => n.id === ids.get(70))!.state).toBe(
      'removed',
    );
    const back = draw('return');
    expect(back.nodes.map((n) => n.value)).toEqual(['30', '50', '60', '80']);
  });

  it('moves the root label with the root', () => {
    const tree = new BinarySearchTree([50, 30, 70], { origin });
    const steps = collect(removeSteps(tree.snapshot(), 50)).steps;
    const root = (step: TreeStep) =>
      renderTreeStep(step, origin).scene.nodes.find((n) =>
        n.above.includes('root'),
      )!.value;
    expect(root(steps[0])).toBe('50');
    expect(root(steps[steps.length - 1])).toBe('70');
  });

  it('draws nothing, framing nothing, for an empty tree', () => {
    const steps = collect(
      removeSteps(new BinarySearchTree([4]).snapshot(), 4),
    ).steps;
    expect(renderTreeStep(steps[steps.length - 1], origin)).toEqual({
      scene: { nodes: [], edges: [] },
      focus: null,
    });
  });
});
