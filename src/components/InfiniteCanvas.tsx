import { type Ref, useEffect, useImperativeHandle, useRef } from 'react';

import { type Camera, type Point, screenToWorld } from '../canvas/camera';
import {
  createFrameScheduler,
  type FrameScheduler,
} from '../canvas/frameScheduler';
import { attachGestures } from '../canvas/gestures';
import { cursorOnHover, grabOnPress } from '../canvas/pressPolicy';
import { renderScene } from '../canvas/renderScene';
import { type Rect } from '../canvas/style/geometry';
import { CANVAS_FONT_FACES, readPalette } from '../canvas/style/palette';
import {
  applyResize,
  INITIAL_LAYOUT,
  type Layout,
  measure,
  type Measured,
  revealRect,
} from '../canvas/viewport';
import {
  WELCOME_FADE_MS,
  welcomeAlpha,
  type WelcomeLine,
} from '../canvas/welcome';
import { type Placeable, World } from '../canvas/world';
import type { Scene } from '../structures/scene';

/** What the rest of the app can ask of the canvas. */
export type CanvasHandle = {
  /** Redraws `item` after it changed (its layout is redone). */
  update: (item: Placeable) => void;
  /** Takes `item` off the canvas, deselecting it if it was selected. */
  remove: (item: Placeable) => void;
  /**
   * Draws `item` with `render` in place of its own layout, fading
   * everything else, as an algorithm runs on it; null goes back to normal.
   */
  showRun: (item: Placeable, render: (() => Scene) | null) => void;
  /** Pans, only if needed, so world rect `rect` is in view. */
  reveal: (rect: Rect) => void;
};

const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };
/** How close (screen px) a press must be to a structure to grab it. */
const PICK_SLOP = 6;

/**
 * Full-size pannable, zoomable canvas. All state lives in this effect, not in
 * React, so gestures never re-render; the logic is in src/canvas/.
 */
type InfiniteCanvasProps = {
  ref?: Ref<CanvasHandle>;
  /** The part of the canvas (screen pixels) covered by other UI. */
  obscured?: () => Rect | null;
  /**
   * Where (in screen pixels) the world origin should start, given the
   * canvas size: e.g. the middle of what a sidebar leaves visible. Read once,
   * on the first layout.
   */
  startFocus?: (size: { width: number; height: number }) => Point;
  /**
   * While set, the next tap on the canvas places a new item there (centered
   * on the tap) instead of selecting; presses pan rather than drag.
   */
  placing?: (() => Placeable) | null;
  /** Called with the item a tap just placed. */
  onPlaced?: (item: Placeable) => void;
  /** Called whenever the selection changes (null: nothing selected). */
  onSelect?: (item: Placeable | null) => void;
  /**
   * The selection can't change: taps do nothing, and only the selected
   * structure can be dragged (everything else pans). Set while an algorithm
   * runs on it.
   */
  locked?: boolean;
  /**
   * Drawn at the world origin while the canvas is empty: faded out when the
   * first item lands, back in when the last one goes.
   */
  welcome?: readonly WelcomeLine[] | null;
};

export function InfiniteCanvas({
  ref,
  obscured,
  startFocus,
  placing = null,
  onPlaced,
  onSelect,
  locked = false,
  welcome = null,
}: InfiniteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The effect runs once, so it reads the latest props through a ref.
  const props = useRef({
    startFocus,
    placing,
    onPlaced,
    onSelect,
    obscured,
    locked,
    welcome,
  });
  useEffect(() => {
    props.current = {
      startFocus,
      placing,
      onPlaced,
      onSelect,
      obscured,
      locked,
      welcome,
    };
  });
  // The effect's world and frame scheduler, for the handle.
  const live = useRef<{
    world: World<Placeable>;
    frames: FrameScheduler;
    camera: () => Camera;
    setCamera: (next: Camera) => void;
    size: () => { width: number; height: number };
  } | null>(null);
  // New welcome text (touch and mouse word it differently): redraw.
  useEffect(() => {
    live.current?.frames.request();
  }, [welcome]);
  useImperativeHandle(
    ref,
    () => ({
      update: (item) => {
        if (!live.current) return;
        live.current.world.invalidate(item);
        live.current.frames.request();
      },
      remove: (item) => {
        if (!live.current) return;
        const { world, frames } = live.current;
        const wasSelected = world.selected === item;
        world.remove(item);
        if (wasSelected) props.current.onSelect?.(null);
        frames.request();
      },
      showRun: (item, render) => {
        if (!live.current) return;
        const { world, frames } = live.current;
        world.override(item, render);
        world.focus(render ? item : null);
        frames.request();
      },
      reveal: (rect) => {
        if (!live.current) return;
        const { camera, setCamera, size } = live.current;
        const current = camera();
        const next = revealRect(
          current,
          size(),
          props.current.obscured?.() ?? null,
          rect,
        );
        if (next !== current) setCamera(next);
      },
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let layout: Layout = INITIAL_LAYOUT;
    let viewport: Measured = measure(
      { contentRect: { width: 0, height: 0 } },
      devicePixelRatio,
    );
    const style = getComputedStyle(canvas);
    const palette = readPalette((name) => style.getPropertyValue(name));
    const camera = () => layout.camera ?? DEFAULT_CAMERA;
    // Empty at first: the welcome says how to add a structure.
    const world = new World<Placeable>([]);
    const select = (item: Placeable | null) => {
      if (world.selected === item) return;
      world.select(item);
      props.current.onSelect?.(item);
    };
    /**
     * The structure at a screen point. With `outline`, the empty space inside
     * the selected structure's outline counts as that structure (a mouse can
     * grab a sparse tree by its gaps); without, only nodes count, so on touch
     * a structure filling the screen still leaves room to pan and deselect.
     */
    const pickAt = (screen: Point, outline = true) => {
      const cam = camera();
      return world.pick(screenToWorld(cam, screen), PICK_SLOP / cam.zoom, {
        outline,
      });
    };

    // The welcome shows while the world is empty, fading as that changes.
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let welcomeShown = true;
    let welcomeChangedAt = -Infinity;
    const draw = () => {
      const now = performance.now();
      const empty = world.drawOrder().length === 0;
      if (empty !== welcomeShown) {
        welcomeShown = empty;
        welcomeChangedAt = now;
      }
      const fade = reducedMotion.matches ? 0 : WELCOME_FADE_MS;
      const lines = props.current.welcome;
      renderScene(
        ctx,
        camera(),
        viewport,
        palette,
        world.layers(),
        world.selectionBounds(),
        lines
          ? {
              lines,
              alpha: welcomeAlpha(welcomeShown, welcomeChangedAt, now, fade),
            }
          : null,
      );
      // Mid-fade: keep drawing until it's done.
      if (now - welcomeChangedAt < fade) frames.request();
    };
    const frames = createFrameScheduler(
      draw,
      (cb) => requestAnimationFrame(cb),
      (id) => cancelAnimationFrame(id),
    );

    const setCamera = (next: Camera) => {
      layout = { ...layout, camera: next };
      frames.request();
    };
    live.current = {
      world,
      frames,
      camera,
      setCamera,
      size: () => viewport,
    };

    const resize = new ResizeObserver(([entry]) => {
      viewport = measure(entry, devicePixelRatio);
      const focus = layout.camera
        ? undefined
        : props.current.startFocus?.(viewport);
      layout = applyResize(layout, viewport, focus);
      canvas.width = viewport.deviceWidth;
      canvas.height = viewport.deviceHeight;
      // Resizing clears the canvas; this runs before paint, so draw now.
      draw();
    });
    try {
      resize.observe(canvas, { box: 'device-pixel-content-box' });
    } catch {
      resize.observe(canvas); // Safari
    }

    // Canvas text doesn't load web fonts by itself: load them, then redraw.
    let disposed = false;
    Promise.all(CANVAS_FONT_FACES.map((face) => document.fonts.load(face)))
      .catch(() => undefined)
      .then(() => {
        if (!disposed) frames.request();
      });

    const detach = attachGestures(canvas, {
      getCamera: camera,
      setCamera,
      // What a press grabs is decided by grabOnPress (mouse: anything;
      // touch and pen: only the selection; placing: nothing). The rest pan.
      startDrag: (screen, pointerType) => {
        const hit = grabOnPress({
          hit: pickAt(screen, pointerType === 'mouse'),
          selected: world.selected,
          pointerType,
          placing: props.current.placing !== null,
          locked: props.current.locked,
        });
        if (!hit) return false;
        select(hit);
        world.startDrag(hit);
        frames.request();
        return true;
      },
      drag: (dx, dy) => {
        const { zoom } = camera();
        world.dragBy(dx / zoom, dy / zoom);
        frames.request();
      },
      endDrag: () => world.endDrag(),
      // A tap places what's being placed; otherwise it selects what's
      // there, and a tap on empty canvas clears the selection.
      tap: (screen) => {
        if (props.current.locked) return;
        const { placing: create, onPlaced: placed } = props.current;
        if (create) {
          const item = create();
          world.add(item, screenToWorld(camera(), screen));
          select(item);
          frames.request();
          placed?.(item);
          return;
        }
        // Only nodes count, so a tap in an outline's empty space deselects.
        select(pickAt(screen, false));
        frames.request();
      },
      cursorAt: (screen) =>
        cursorOnHover({
          hit: pickAt(screen),
          selected: world.selected,
          placing: props.current.placing !== null,
          locked: props.current.locked,
        }),
    });

    return () => {
      live.current = null;
      disposed = true;
      detach();
      resize.disconnect();
      frames.cancel();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full touch-none select-none [-webkit-touch-callout:none] ${
        placing ? 'cursor-crosshair' : 'cursor-grab'
      }`}
    />
  );
}
