import { describe, expect, it } from 'vitest';

import { containsPoint, type Rect } from '../../canvas/style/geometry';
import { LinkedList } from '../../structures/LinkedList';
import { nodeBounds, nodeRect } from '../../structures/scene';
import { insertHeadSteps } from './insertHead';
import { DROP, LIST_PITCH, renderListStep } from './listScene';
import { ListModel, type ListStep } from './listStep';
import { removeValueSteps } from './removeValue';
import { reverseSteps } from './reverse';
import { searchSteps } from './search';
import { collect, randomLists } from './testUtils';

const origin = { x: 100, y: -50 };

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Every step of every list program on `values`. */
function allSteps(values: number[]): ListStep[] {
  const list = new LinkedList(values);
  const nodes = list.nodes();
  return [
    ...collect(searchSteps(nodes, values.at(-1)!)),
    ...collect(searchSteps(nodes, 99)),
    ...collect(reverseSteps(nodes)),
    ...collect(insertHeadSteps(nodes, 5, list.nextNodeId())),
    ...collect(removeValueSteps(nodes, values[0])),
    ...collect(removeValueSteps(nodes, values.at(-1)!)),
    ...collect(removeValueSteps(nodes, values[Math.floor(values.length / 2)])),
    ...collect(removeValueSteps(nodes, 99)),
  ];
}

/** A step of `list` as it is, with nothing of a run's on top. */
const plain = (list: LinkedList) =>
  new ListModel(list.nodes(), 'run').step([], '', []);

describe('renderListStep', () => {
  it('draws the unchanged list exactly as it lays itself out', () => {
    for (const values of [[7], [3, 8], [3, 8, 5, 1], [1, 1, null]]) {
      const list = new LinkedList(values, { origin });
      expect(renderListStep(plain(list), origin).scene).toEqual(list.layout());
    }
  });

  it('draws the first step of reverse exactly as the list draws', () => {
    // It only sets previous to null: nothing to show yet.
    const list = new LinkedList([4, 2, 6], { origin });
    const first = collect(reverseSteps(list.nodes()))[0];
    expect(renderListStep(first, origin).scene).toEqual(list.layout());
  });

  it('labels head, tail and pointers, in that order', () => {
    const list = new LinkedList([3, 8]);
    const model = new ListModel(list.nodes(), 'run');
    const [a, b] = list.nodes().map((n) => n.id);
    model.point('current', b);
    model.point('previous', a);
    const { scene } = renderListStep(model.step([], '', []), origin);
    expect(scene.nodes.map((n) => n.above)).toEqual([
      ['head', 'previous'],
      ['tail', 'current'],
    ]);
  });

  it('draws edges from the step, not the list', () => {
    const list = new LinkedList([3, 8, 5], { origin });
    const flips = collect(reverseSteps(list.nodes())).filter((s) =>
      /^Point/.test(s.message),
    );
    const [a, b, c] = list.nodes().map((n) => n.id);
    expect(flips.map((s) => renderListStep(s, origin).scene.edges)).toEqual([
      [{ from: b, to: c }],
      [{ from: b, to: a }],
      [
        { from: b, to: a },
        { from: c, to: b },
      ],
    ]);
    // Nodes never move while the edges flip.
    for (const step of collect(reverseSteps(list.nodes())))
      expect(
        renderListStep(step, origin).scene.nodes.map((n) => n.center),
      ).toEqual(list.layout().nodes.map((n) => n.center));
  });

  it('puts tail on the last node reached from head', () => {
    const list = new LinkedList([3, 8, 5]);
    const steps = collect(reverseSteps(list.nodes()));
    const [a, , c] = list.nodes().map((n) => n.id);
    const tailAt = (step: ListStep) =>
      renderListStep(step, origin).scene.nodes.find((n) =>
        n.above.includes('tail'),
      )?.id;
    // The head's next is turned to null first: the list from head is it alone.
    const firstFlip = steps.find((s) => /^Point/.test(s.message))!;
    expect(tailAt(firstFlip)).toBe(a);
    expect(tailAt(steps[0])).toBe(c);
    expect(tailAt(steps.at(-1)!)).toBe(a);
  });

  it('places a new head one pitch left of the first node', () => {
    const list = new LinkedList([3, 8], { origin });
    const steps = collect(insertHeadSteps(list.nodes(), 1, 'new'));
    const { scene } = renderListStep(steps[0], origin);
    const first = list.layout().nodes[0];
    expect(scene.nodes[0]).toMatchObject({
      id: 'new',
      center: { x: first.center.x - LIST_PITCH, y: first.center.y },
      above: ['newNode'],
      state: 'active',
    });
    expect(scene.edges).toHaveLength(1);
    expect(renderListStep(steps[1], origin).scene.edges[0]).toEqual({
      from: 'new',
      to: first.id,
    });
    expect(renderListStep(steps[2], origin).scene.nodes[0].above).toEqual([
      'head',
      'newNode',
    ]);
  });

  it('matches the list after an insert, but for where the new head sits', () => {
    const list = new LinkedList([3, 8], { origin });
    const done = collect(
      insertHeadSteps(list.nodes(), 1, list.nextNodeId()),
    ).at(-1)!;
    list.insertHead(1);
    const drawn = renderListStep(done, origin).scene;
    const own = list.layout();
    const strip = (s: typeof own) => ({
      ids: s.nodes.map((n) => n.id),
      above: s.nodes.map((n) => n.above),
      edges: s.edges,
    });
    expect(strip(drawn)).toEqual(strip(own));
  });

  it('drops an unlinked node below its place', () => {
    const list = new LinkedList([4, 5, 6], { origin });
    const unlink = collect(removeValueSteps(list.nodes(), 5)).find((s) =>
      /^Link/.test(s.message),
    )!;
    const { scene } = renderListStep(unlink, origin);
    const own = list.layout().nodes;
    expect(scene.nodes[1].center).toEqual({
      x: own[1].center.x,
      y: own[1].center.y + DROP,
    });
    expect(scene.nodes[1].state).toBe('removed');
    // Its labels clear the row above.
    const labelsTop = nodeBounds(scene.nodes[1]).y;
    expect(labelsTop).toBeGreaterThanOrEqual(nodeRect(scene.nodes[0]).y + 48);
    expect(scene.edges).toEqual([
      { from: own[0].id, to: own[2].id },
      { from: own[1].id, to: own[2].id },
    ]);
  });

  it('never overlaps nodes, at any step of any program', () => {
    for (const values of randomLists(24)) {
      for (const step of allSteps(values)) {
        const rects = renderListStep(step, origin).scene.nodes.map(nodeRect);
        for (let i = 0; i < rects.length; i++)
          for (let j = i + 1; j < rects.length; j++)
            expect(overlaps(rects[i], rects[j])).toBe(false);
      }
    }
  });

  it('gives every node its own id, and edges only between them', () => {
    for (const values of randomLists(12)) {
      for (const step of allSteps(values)) {
        const { scene } = renderListStep(step, origin);
        const ids = scene.nodes.map((n) => n.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const edge of scene.edges) {
          expect(ids).toContain(edge.from);
          expect(ids).toContain(edge.to);
        }
      }
    }
  });

  it('frames the nodes each step is about, with their labels', () => {
    for (const step of allSteps([6, 2, 7, 3])) {
      const { scene, focus } = renderListStep(step, origin);
      expect(focus).not.toBeNull();
      for (const node of scene.nodes) {
        if (!step.focus.includes(node.id)) continue;
        const b = nodeBounds(node);
        expect(containsPoint(focus!, { x: b.x, y: b.y })).toBe(true);
        expect(containsPoint(focus!, { x: b.x + b.w, y: b.y + b.h })).toBe(
          true,
        );
      }
    }
  });

  it('frames the whole list when a step names no node', () => {
    const list = new LinkedList([1, 2], { origin });
    const steps = collect(removeValueSteps(list.nodes(), 9));
    const missing = steps.at(-2)!;
    expect(missing.focus).toEqual([]);
    const { focus } = renderListStep(missing, origin);
    for (const node of list.layout().nodes)
      expect(containsPoint(focus!, node.center)).toBe(true);
  });

  it('draws where the origin is now', () => {
    const list = new LinkedList([1, 2]);
    const step = collect(searchSteps(list.nodes(), 2))[1];
    const before = renderListStep(step, { x: 0, y: 0 });
    const after = renderListStep(step, { x: 30, y: 40 });
    expect(after.scene.nodes[0].center).toEqual({
      x: before.scene.nodes[0].center.x + 30,
      y: before.scene.nodes[0].center.y + 40,
    });
    expect(after.focus!.x).toBe(before.focus!.x + 30);
    expect(after.focus!.y).toBe(before.focus!.y + 40);
  });
});
