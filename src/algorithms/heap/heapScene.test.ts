import { describe, expect, it } from 'vitest';

import { containsPoint, type Rect } from '../../canvas/style/geometry';
import { Heap } from '../../structures/Heap';
import { nodeRect, type SceneNode } from '../../structures/scene';
import { heapPopSteps, popLineOf } from './heapPop';
import { heapPushSteps, pushLineOf } from './heapPush';
import { renderHeapStep } from './heapScene';
import { heapStep, type HeapStep } from './heapStep';
import { collect } from './testing';

const origin = { x: 100, y: -50 };

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const byId = (nodes: SceneNode[]) => new Map(nodes.map((n) => [n.id, n]));

const heapOf = (n: number) =>
  new Heap(
    Array.from({ length: n }, (_, k) => (k * 7) % 11),
    { origin },
  );

/** Every step of a push and a pop on a heap of `n` values. */
const allSteps = (n: number): HeapStep[] => {
  const values = heapOf(n).values();
  return [
    ...collect(heapPushSteps(values, -5)).steps,
    ...(n > 0 ? collect(heapPopSteps(values)).steps : []),
  ];
};

/** A step that changes nothing about how the heap looks. */
const plain = (values: number[]) =>
  heapStep(
    { lineOf: () => 1, linesOf: () => [1] },
    null,
    'Done',
    values,
    {},
    [],
  );

describe('renderHeapStep', () => {
  it('reproduces the heap’s own layout from an unchanged snapshot', () => {
    for (const n of [1, 2, 3, 7, 8, 15, 30]) {
      const heap = heapOf(n);
      expect(renderHeapStep(plain(heap.values()), origin).scene).toEqual(
        heap.layout(),
      );
    }
  });

  it('ends a run looking as the heap will once it is applied', () => {
    const heap = heapOf(9);
    const push = collect(heapPushSteps(heap.values(), 0)).steps.at(-1)!;
    const pop = collect(heapPopSteps(heap.values())).steps.at(-2)!;
    const pushed = heapOf(9);
    pushed.push(0);
    const popped = heapOf(9);
    popped.pop();
    const ignoringStates = (nodes: SceneNode[]) =>
      nodes.map(({ id, center, value, above, below }) => ({
        id,
        center,
        value,
        above,
        below,
      }));
    expect(ignoringStates(renderHeapStep(push, origin).scene.nodes)).toEqual(
      ignoringStates(pushed.layout().nodes),
    );
    expect(renderHeapStep(pop, origin).scene).toEqual(popped.layout());
  });

  it('starts a run without moving anything', () => {
    const heap = heapOf(6);
    const first = collect(heapPopSteps(heap.values())).steps[0];
    const scene = renderHeapStep(first, origin).scene;
    expect(scene.nodes.map((n) => [n.id, n.center, n.value])).toEqual(
      heap.layout().nodes.map((n) => [n.id, n.center, n.value]),
    );
    expect(scene.edges).toEqual(heap.layout().edges);
  });

  it('never overlaps nodes, at any step, for many sizes', () => {
    for (let n = 0; n <= 20; n++) {
      for (const step of allSteps(n)) {
        const rects = renderHeapStep(step, origin).scene.nodes.map(nodeRect);
        for (let i = 0; i < rects.length; i++)
          for (let j = i + 1; j < rects.length; j++)
            expect(overlaps(rects[i], rects[j]), `n=${n}`).toBe(false);
      }
    }
  });

  it('gives every node its own id, and edges join real nodes', () => {
    for (const n of [0, 1, 5, 12]) {
      for (const step of allSteps(n)) {
        const { nodes, edges } = renderHeapStep(step, origin).scene;
        const ids = new Set(nodes.map((node) => node.id));
        expect(ids.size).toBe(nodes.length);
        for (const edge of edges) {
          expect(ids.has(edge.from)).toBe(true);
          expect(ids.has(edge.to)).toBe(true);
        }
      }
    }
  });

  it('mirrors values, states and pointers on the cell and tree node', () => {
    for (const n of [1, 4, 11]) {
      for (const step of allSteps(n)) {
        const nodes = byId(renderHeapStep(step, origin).scene.nodes);
        step.values.forEach((value, k) => {
          const cell = nodes.get(`cell-${k}`)!;
          const tree = nodes.get(`tree-${k}`)!;
          expect(cell.value).toBe(String(value));
          expect(tree.value).toBe(String(value));
          expect(cell.state).toBe(step.states[k]);
          expect(tree.state).toBe(step.states[k]);
          const names = step.pointers
            .filter((p) => p.index === k)
            .map((p) => p.name);
          expect(cell.above).toEqual(names);
          expect(tree.above).toEqual(k === 0 ? ['root', ...names] : names);
          expect(cell.below).toEqual([String(k)]);
        });
      }
    }
  });

  it('shows a swap in both views', () => {
    const steps = collect(heapPushSteps([1, 3, 2], 0)).steps;
    const swap = steps.find((s) => s.line === pushLineOf('swap'))!;
    const nodes = byId(renderHeapStep(swap, origin).scene.nodes);
    for (const id of ['cell-1', 'tree-1']) {
      expect(nodes.get(id)!.value).toBe('0');
      expect(nodes.get(id)!.state).toBe('active');
      expect(nodes.get(id)!.above).toContain('parentIndex');
    }
    for (const id of ['cell-3', 'tree-3']) {
      expect(nodes.get(id)!.value).toBe('3');
      expect(nodes.get(id)!.state).toBe('active');
      expect(nodes.get(id)!.above).toContain('index');
    }
  });

  it('draws the value taken off the end as removed, in both views', () => {
    const steps = collect(heapPopSteps([1, 3, 2])).steps;
    const take = steps.find((s) => s.line === popLineOf('take-last'))!;
    const nodes = byId(renderHeapStep(take, origin).scene.nodes);
    expect(nodes.get('cell-2')!.state).toBe('removed');
    expect(nodes.get('tree-2')!.state).toBe('removed');
  });

  it('frames both views of the indexes each step is about', () => {
    for (const n of [1, 6, 13]) {
      for (const step of allSteps(n)) {
        const { scene, focus } = renderHeapStep(step, origin);
        expect(focus).not.toBeNull();
        const wanted =
          step.focus.length > 0 ? step.focus : step.values.map((_, k) => k);
        const nodes = byId(scene.nodes);
        for (const k of wanted) {
          expect(containsPoint(focus!, nodes.get(`cell-${k}`)!.center)).toBe(
            true,
          );
          expect(containsPoint(focus!, nodes.get(`tree-${k}`)!.center)).toBe(
            true,
          );
        }
      }
    }
  });

  it('keeps the focus to the step’s own indexes', () => {
    const first = collect(heapPopSteps(heapOf(15).values())).steps[0];
    expect(first.focus).toEqual([0]);
    const { scene, focus } = renderHeapStep(first, origin);
    const nodes = byId(scene.nodes);
    expect(containsPoint(focus!, nodes.get('cell-14')!.center)).toBe(false);
    expect(containsPoint(focus!, nodes.get('tree-14')!.center)).toBe(false);
  });

  it('draws each step where the heap is now', () => {
    const step = collect(heapPushSteps([1, 2], 0)).steps[0];
    const before = renderHeapStep(step, { x: 0, y: 0 });
    const after = renderHeapStep(step, { x: 50, y: 20 });
    after.scene.nodes.forEach((node, k) => {
      expect(node.center).toEqual({
        x: before.scene.nodes[k].center.x + 50,
        y: before.scene.nodes[k].center.y + 20,
      });
    });
    expect(after.focus).toEqual({
      ...before.focus!,
      x: before.focus!.x + 50,
      y: before.focus!.y + 20,
    });
  });
});
