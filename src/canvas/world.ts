import type { Scene } from '../structures/scene';
import { nodeRect, sceneBounds } from '../structures/scene';
import type { Point } from './camera';
import { center, containsPoint, type Rect } from './style/geometry';
import { padRect, SELECTION_PADDING } from './style/selection';

/** Anything the world can hold: it has a position and lays itself out. */
export type Placeable = { origin: Point; layout(): Scene };

/**
 * The structures on the canvas and which one is selected. Picking, moving
 * and draw order live here, without any DOM, so they can be tested alone.
 * Layouts are cached and redone only when an item changes.
 */
export class World<T extends Placeable = Placeable> {
  private readonly items: T[];
  private selectedItem: T | null = null;
  /** What the current drag grabbed; kept apart from the selection. */
  private dragged: T | null = null;
  private readonly cache = new Map<T, Scene>();
  /** Scenes drawn in place of an item's own layout (an algorithm run). */
  private readonly overrides = new Map<T, () => Scene>();
  /** While set, every other item is drawn faded. */
  private focused: T | null = null;

  constructor(items: readonly T[]) {
    this.items = [...items];
  }

  get selected(): T | null {
    return this.selectedItem;
  }

  /**
   * Selects `item` (or nothing) and brings it to the front, where it stays
   * after it is deselected. Throws if `item` isn't in the world.
   */
  select(item: T | null): void {
    if (item !== null) {
      const index = this.items.indexOf(item);
      if (index === -1) {
        throw new RangeError('Cannot select an item that is not in the world');
      }
      this.items.splice(index, 1);
      this.items.push(item);
    }
    this.selectedItem = item;
  }

  /**
   * Adds `item` on top of everything. With `at`, the item is moved so the
   * middle of its bounds (nodes and labels) lands on that world point.
   */
  add(item: T, at?: Point): void {
    if (this.items.includes(item)) {
      throw new RangeError('This item is already in the world');
    }
    this.items.push(item);
    if (at) {
      const bounds = sceneBounds(this.sceneOf(item));
      const middle = bounds ? center(bounds) : item.origin;
      this.moveBy(item, at.x - middle.x, at.y - middle.y);
    }
  }

  /**
   * Takes `item` out of the world, clearing the selection or drag if it was
   * that item. Returns false if it wasn't in the world.
   */
  remove(item: T): boolean {
    const index = this.items.indexOf(item);
    if (index === -1) return false;
    this.items.splice(index, 1);
    this.cache.delete(item);
    this.overrides.delete(item);
    if (this.focused === item) this.focused = null;
    if (this.selectedItem === item) this.selectedItem = null;
    if (this.dragged === item) this.dragged = null;
    return true;
  }

  /** Items back to front. */
  drawOrder(): T[] {
    return [...this.items];
  }

  sceneOf(item: T): Scene {
    let scene = this.cache.get(item);
    if (!scene) {
      scene = (this.overrides.get(item) ?? (() => item.layout()))();
      this.cache.set(item, scene);
    }
    return scene;
  }

  /** Scenes in draw order. */
  scenes(): Scene[] {
    return this.drawOrder().map((item) => this.sceneOf(item));
  }

  /** Scenes in draw order, each saying whether it's drawn faded. */
  layers(): { scene: Scene; faded: boolean }[] {
    return this.drawOrder().map((item) => ({
      scene: this.sceneOf(item),
      faded: this.focused !== null && item !== this.focused,
    }));
  }

  /**
   * Draws `item` with `render` in place of its own layout, or goes back to
   * its layout with null. Picking and bounds follow what's drawn. `render`
   * is asked again whenever the item moves or is invalidated, so it can
   * read the item's current position.
   */
  override(item: T, render: (() => Scene) | null): void {
    if (render) this.overrides.set(item, render);
    else this.overrides.delete(item);
    this.cache.delete(item);
  }

  /** Fades every item but `item`; null fades nothing. */
  focus(item: T | null): void {
    this.focused = item;
  }

  /** Forget cached layouts, after an item changed (states, pointers…). */
  invalidate(item?: T): void {
    if (item) this.cache.delete(item);
    else this.cache.clear();
  }

  /** Moves `item` by `dx`, `dy` world units. Deltas that aren't finite are ignored. */
  moveBy(item: T, dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    item.origin = { x: item.origin.x + dx, y: item.origin.y + dy };
    this.cache.delete(item);
  }

  /** Starts dragging `item`. Throws if it isn't in the world. */
  startDrag(item: T): void {
    if (!this.items.includes(item)) {
      throw new RangeError('Cannot drag an item that is not in the world');
    }
    this.dragged = item;
  }

  /**
   * Moves the dragged item by world units. It moves what was grabbed, even
   * if the selection changed since; with no drag, nothing moves.
   */
  dragBy(dx: number, dy: number): void {
    if (this.dragged) this.moveBy(this.dragged, dx, dy);
  }

  endDrag(): void {
    this.dragged = null;
  }

  /** The selected item's bounds (nodes and labels), or null. */
  selectionBounds(): Rect | null {
    return this.selectedItem
      ? sceneBounds(this.sceneOf(this.selectedItem))
      : null;
  }

  /**
   * The item at world point `p`. Nodes are checked topmost first, so an
   * item showing through the selected one's gaps can still be grabbed; then
   * anywhere inside the selected item's outline counts as that item, unless
   * `outline` is false (then only nodes count). `slop` widens every target.
   */
  pick(p: Point, slop = 0, { outline = true } = {}): T | null {
    const order = this.drawOrder();
    for (let i = order.length - 1; i >= 0; i--) {
      const item = order[i];
      const hit = this.sceneOf(item).nodes.some((n) =>
        containsPoint(nodeRect(n), p, slop),
      );
      if (hit) return item;
    }
    const bounds = outline ? this.selectionBounds() : null;
    if (bounds && containsPoint(padRect(bounds, SELECTION_PADDING), p, slop)) {
      return this.selectedItem;
    }
    return null;
  }
}
