import { describe, expect, it } from 'vitest';

import { nodeBounds, type Scene, sceneBounds } from '../structures/scene';
import { padRect, SELECTION_PADDING } from './style/selection';
import { type Placeable, World } from './world';

/** A one-row stand-in: `count` 96×48 nodes, 100 apart, from its origin. */
class Row implements Placeable {
  origin: { x: number; y: number };
  layouts = 0;
  readonly name: string;
  private readonly count: number;

  constructor(name: string, x: number, y: number, count = 2) {
    this.name = name;
    this.origin = { x, y };
    this.count = count;
  }

  layout(): Scene {
    this.layouts++;
    return {
      nodes: Array.from({ length: this.count }, (_, i) => ({
        id: `${this.name}-${i}`,
        center: { x: this.origin.x + 48 + i * 200, y: this.origin.y + 24 },
        value: String(i),
        state: 'default' as const,
        above: [],
        below: [],
      })),
      edges: [],
    };
  }
}

const setup = () => {
  const a = new Row('a', 0, 0);
  const b = new Row('b', 0, 200);
  return { a, b, world: new World([a, b]) };
};

describe('World', () => {
  describe('selection', () => {
    it('starts with nothing selected', () => {
      expect(setup().world.selected).toBeNull();
      expect(setup().world.selectionBounds()).toBeNull();
    });

    it('selects and deselects', () => {
      const { a, world } = setup();
      world.select(a);
      expect(world.selected).toBe(a);
      world.select(null);
      expect(world.selected).toBeNull();
    });

    it('refuses an item that is not in the world', () => {
      expect(() => setup().world.select(new Row('x', 0, 0))).toThrow(
        RangeError,
      );
    });

    it('reports the selected item’s bounds', () => {
      const { a, world } = setup();
      world.select(a);
      expect(world.selectionBounds()).toEqual(sceneBounds(a.layout()));
    });
  });

  describe('draw order', () => {
    it('keeps the given order with nothing selected', () => {
      const { a, b, world } = setup();
      expect(world.drawOrder()).toEqual([a, b]);
    });

    it('draws the selected item last, on top', () => {
      const { a, b, world } = setup();
      world.select(a);
      expect(world.drawOrder()).toEqual([b, a]);
      expect(world.scenes().map((s) => s.nodes[0].id)).toEqual(['b-0', 'a-0']);
    });
  });

  describe('pick', () => {
    it('hits an item on its nodes', () => {
      const { a, b, world } = setup();
      expect(world.pick({ x: 10, y: 10 })).toBe(a);
      expect(world.pick({ x: 210, y: 210 })).toBe(b);
    });

    it('misses empty space, including gaps between an unselected item’s nodes', () => {
      const { world } = setup();
      expect(world.pick({ x: 500, y: 500 })).toBeNull();
      expect(world.pick({ x: 150, y: 24 })).toBeNull(); // between a's nodes
    });

    it('widens targets by the slop', () => {
      const { a, world } = setup();
      expect(world.pick({ x: 100, y: 24 })).toBeNull();
      expect(world.pick({ x: 100, y: 24 }, 5)).toBe(a);
    });

    it('takes anywhere inside the selected item’s outline, gaps included', () => {
      const { a, world } = setup();
      world.select(a);
      expect(world.pick({ x: 150, y: 24 })).toBe(a);
      // On the outline's padding, just outside the nodes.
      expect(world.pick({ x: -SELECTION_PADDING, y: 24 })).toBe(a);
      expect(world.pick({ x: -SELECTION_PADDING - 1, y: 24 })).toBeNull();
    });

    it('picks the topmost item where two overlap', () => {
      const a = new Row('a', 0, 0);
      const b = new Row('b', 50, 0);
      const world = new World([a, b]);
      expect(world.pick({ x: 60, y: 24 })).toBe(b); // b draws on top
      world.select(a);
      expect(world.pick({ x: 60, y: 24 })).toBe(a); // now a does
    });

    it('picks nothing in an empty world', () => {
      expect(new World([]).pick({ x: 0, y: 0 })).toBeNull();
    });
  });

  describe('moving', () => {
    it('moves an item by world units', () => {
      const { a, world } = setup();
      world.moveBy(a, 30, -10);
      expect(a.origin).toEqual({ x: 30, y: -10 });
      expect(world.sceneOf(a).nodes[0].center).toEqual({ x: 78, y: 14 });
    });

    it('ignores deltas that are not finite', () => {
      const { a, world } = setup();
      world.moveBy(a, NaN, 5);
      world.moveBy(a, 5, Infinity);
      expect(a.origin).toEqual({ x: 0, y: 0 });
    });

    it('moves the selection outline with the item', () => {
      const { a, world } = setup();
      world.select(a);
      const before = world.selectionBounds()!;
      world.moveBy(a, 100, 50);
      expect(world.selectionBounds()).toEqual({
        ...before,
        x: before.x + 100,
        y: before.y + 50,
      });
    });

    it('picks an item at its new position', () => {
      const { a, world } = setup();
      world.moveBy(a, 1000, 0);
      expect(world.pick({ x: 10, y: 10 })).toBeNull();
      expect(world.pick({ x: 1010, y: 10 })).toBe(a);
    });
  });

  describe('layout cache', () => {
    it('lays an item out once until it changes', () => {
      const { a, world } = setup();
      world.scenes();
      world.scenes();
      world.pick({ x: 10, y: 10 });
      expect(a.layouts).toBe(1);
      world.moveBy(a, 1, 1);
      world.scenes();
      expect(a.layouts).toBe(2);
    });

    it('lays out again after invalidate', () => {
      const { a, b, world } = setup();
      world.scenes();
      world.invalidate(a);
      world.scenes();
      expect([a.layouts, b.layouts]).toEqual([2, 1]);
      world.invalidate();
      world.scenes();
      expect([a.layouts, b.layouts]).toEqual([3, 2]);
    });
  });

  it('copies the list it is given', () => {
    const items = [new Row('a', 0, 0)];
    const world = new World(items);
    items.push(new Row('b', 0, 0));
    expect(world.drawOrder()).toHaveLength(1);
  });

  it('uses node bounds with labels for the outline', () => {
    const labelled: Placeable = {
      origin: { x: 0, y: 0 },
      layout: () => ({
        nodes: [
          {
            id: 'n',
            center: { x: 0, y: 0 },
            value: '1',
            state: 'default',
            above: ['head'],
            below: [],
          },
        ],
        edges: [],
      }),
    };
    const world = new World([labelled]);
    world.select(labelled);
    const outline = padRect(world.selectionBounds()!, SELECTION_PADDING);
    expect(outline.y).toBe(
      nodeBounds(labelled.layout().nodes[0]).y - SELECTION_PADDING,
    );
  });
});

describe('World: code-review fixes', () => {
  it('lets another item’s node inside the selected outline be grabbed', () => {
    // a's nodes at x 0–96 and 200–296; b's single node sits in a's gap.
    const a = new Row('a', 0, 0);
    const b = new Row('b', 100, 0, 1);
    const world = new World([a, b]);
    world.select(a);
    expect(world.pick({ x: 150, y: 24 })).toBe(b);
    // The selected item's own nodes, and its empty outline, still pick it.
    expect(world.pick({ x: 10, y: 24 })).toBe(a);
    expect(world.pick({ x: 150, y: -5 })).toBe(a);
  });

  it('keeps an item on top after it is deselected', () => {
    const a = new Row('a', 0, 0);
    const b = new Row('b', 50, 0);
    const world = new World([a, b]);
    world.select(a);
    world.select(null);
    expect(world.drawOrder()).toEqual([b, a]);
    expect(world.pick({ x: 60, y: 24 })).toBe(a);
  });

  it('does not reorder when nothing new is selected', () => {
    const { a, b, world } = setup();
    world.select(null);
    expect(world.drawOrder()).toEqual([a, b]);
  });
});

describe('World.add', () => {
  it('adds an item on top', () => {
    const { a, b, world } = setup();
    const c = new Row('c', 0, 0);
    world.add(c);
    expect(world.drawOrder()).toEqual([a, b, c]);
    expect(world.pick({ x: 10, y: 10 })).toBe(c);
  });

  it('centers the item’s bounds on a world point', () => {
    const world = new World<Row>([]);
    const c = new Row('c', 0, 0); // nodes span x 0–296, y 0–48
    world.add(c, { x: 1000, y: -500 });
    const bounds = world.sceneOf(c).nodes;
    const left = bounds[0].center.x - 48;
    const right = bounds[1].center.x + 48;
    expect((left + right) / 2).toBe(1000);
    expect(bounds[0].center.y).toBe(-500);
  });

  it('centers on the item’s origin when it has no nodes', () => {
    const world = new World<Row>([]);
    const empty = new Row('e', 10, 20, 0);
    world.add(empty, { x: 100, y: 100 });
    expect(empty.origin).toEqual({ x: 100, y: 100 });
  });

  it('refuses an item that is already in the world', () => {
    const { a, world } = setup();
    expect(() => world.add(a)).toThrow(RangeError);
  });

  it('does not select what it adds', () => {
    const { world } = setup();
    world.add(new Row('c', 0, 0));
    expect(world.selected).toBeNull();
  });
});

describe('World drag', () => {
  it('moves the item that was grabbed, even if the selection changes mid-drag', () => {
    const { a, b, world } = setup();
    world.select(a);
    world.startDrag(a);
    world.select(b); // e.g. a structure added from the sidebar mid-drag
    world.dragBy(10, 5);
    expect(a.origin).toEqual({ x: 10, y: 5 });
    expect(b.origin).toEqual({ x: 0, y: 200 });
  });

  it('stops moving anything once the drag ends', () => {
    const { a, world } = setup();
    world.startDrag(a);
    world.endDrag();
    world.dragBy(10, 5);
    expect(a.origin).toEqual({ x: 0, y: 0 });
  });

  it('does nothing when dragging without a grabbed item', () => {
    const { a, b, world } = setup();
    world.select(a);
    world.dragBy(10, 5);
    expect(a.origin).toEqual({ x: 0, y: 0 });
    expect(b.origin).toEqual({ x: 0, y: 200 });
  });

  it('refuses to grab an item that is not in the world', () => {
    expect(() => setup().world.startDrag(new Row('x', 0, 0))).toThrow(
      RangeError,
    );
  });
});

describe('World.pick without the outline', () => {
  it('ignores the empty space inside the selected outline, but still hits nodes', () => {
    const { a, world } = setup();
    world.select(a);
    // Between a's nodes: inside the outline, on no node.
    expect(world.pick({ x: 150, y: 24 }, 0, { outline: false })).toBeNull();
    expect(world.pick({ x: 150, y: 24 })).toBe(a);
    expect(world.pick({ x: 10, y: 24 }, 0, { outline: false })).toBe(a);
  });

  it('finds other items through the selected outline either way', () => {
    const a = new Row('a', 0, 0);
    const b = new Row('b', 100, 0, 1);
    const world = new World([a, b]);
    world.select(a);
    expect(world.pick({ x: 150, y: 24 }, 0, { outline: false })).toBe(b);
  });
});

describe('World.remove', () => {
  it('takes the item out of the world', () => {
    const { a, b, world } = setup();
    expect(world.remove(a)).toBe(true);
    expect(world.drawOrder()).toEqual([b]);
    expect(world.pick({ x: 10, y: 10 })).toBeNull();
  });

  it('clears the selection when the selected item goes', () => {
    const { a, world } = setup();
    world.select(a);
    world.remove(a);
    expect(world.selected).toBeNull();
    expect(world.selectionBounds()).toBeNull();
  });

  it('keeps another selection', () => {
    const { a, b, world } = setup();
    world.select(b);
    world.remove(a);
    expect(world.selected).toBe(b);
  });

  it('ends a drag of the removed item', () => {
    const { a, world } = setup();
    world.startDrag(a);
    world.remove(a);
    const before = { ...a.origin };
    world.dragBy(5, 5);
    expect(a.origin).toEqual(before);
  });

  it('returns false for an item not in the world', () => {
    const { world } = setup();
    expect(world.remove(new Row('c', 0, 0))).toBe(false);
  });

  it('lays a re-added item out afresh', () => {
    const { a, world } = setup();
    world.sceneOf(a);
    world.remove(a);
    world.add(a);
    const layouts = a.layouts;
    world.sceneOf(a);
    expect(a.layouts).toBe(layouts + 1);
  });
});

describe('World overrides', () => {
  const tiny = (name: string): Scene => ({
    nodes: [
      {
        id: name,
        center: { x: 1000, y: 1000 },
        value: name,
        state: 'active',
        above: [],
        below: [],
      },
    ],
    edges: [],
  });

  it('draws, picks and bounds an item by its override', () => {
    const { a, world } = setup();
    world.select(a);
    world.override(a, () => tiny('run'));
    expect(world.sceneOf(a).nodes[0].id).toBe('run');
    expect(world.pick({ x: 1000, y: 1000 })).toBe(a);
    expect(world.pick({ x: 10, y: 10 })).toBeNull();
    expect(world.selectionBounds()).toEqual(sceneBounds(tiny('run')));
  });

  it('asks the override again after a move, so it can follow the item', () => {
    const { a, world } = setup();
    let calls = 0;
    world.override(a, () => {
      calls++;
      return tiny('run');
    });
    world.sceneOf(a);
    world.sceneOf(a);
    expect(calls).toBe(1);
    world.moveBy(a, 5, 5);
    world.sceneOf(a);
    expect(calls).toBe(2);
  });

  it('goes back to the item’s own layout when cleared', () => {
    const { a, world } = setup();
    world.override(a, () => tiny('run'));
    world.sceneOf(a);
    world.override(a, null);
    expect(world.sceneOf(a).nodes[0].id).toBe('a-0');
  });

  it('is dropped with the item', () => {
    const { a, world } = setup();
    world.override(a, () => tiny('run'));
    world.focus(a);
    world.remove(a);
    world.add(a);
    expect(world.sceneOf(a).nodes[0].id).toBe('a-0');
    expect(world.layers().every((l) => !l.faded)).toBe(true);
  });
});

describe('World focus', () => {
  it('fades every item but the focused one', () => {
    const { a, world } = setup();
    world.focus(a);
    expect(world.layers().map((l) => [l.scene.nodes[0].id, l.faded])).toEqual([
      ['a-0', false],
      ['b-0', true],
    ]);
    world.focus(null);
    expect(world.layers().every((l) => !l.faded)).toBe(true);
  });

  it('lists layers in draw order, matching scenes()', () => {
    const { b, world } = setup();
    world.select(b);
    expect(world.layers().map((l) => l.scene)).toEqual(world.scenes());
  });
});
