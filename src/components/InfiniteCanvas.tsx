import { useEffect, useRef } from 'react';

import { type Camera, type Point, screenToWorld } from '../canvas/camera';
import { createFrameScheduler } from '../canvas/frameScheduler';
import { attachGestures } from '../canvas/gestures';
import { grabOnPress } from '../canvas/pressPolicy';
import { renderScene } from '../canvas/renderScene';
import { createSampleStructures } from '../canvas/sampleScene';
import { CANVAS_FONT_FACES, readPalette } from '../canvas/style/palette';
import {
  applyResize,
  INITIAL_LAYOUT,
  type Layout,
  measure,
  type Measured,
} from '../canvas/viewport';
import { type Placeable, World } from '../canvas/world';

const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };
/** How close (screen px) a press must be to a structure to grab it. */
const PICK_SLOP = 6;

/**
 * Full-size pannable, zoomable canvas. All state lives in this effect, not in
 * React, so gestures never re-render; the logic is in src/canvas/.
 */
type InfiniteCanvasProps = {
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
};

export function InfiniteCanvas({
  startFocus,
  placing = null,
  onPlaced,
  onSelect,
}: InfiniteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The effect runs once, so it reads the latest props through a ref.
  const props = useRef({ startFocus, placing, onPlaced, onSelect });
  useEffect(() => {
    props.current = { startFocus, placing, onPlaced, onSelect };
  });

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
    const world = new World<Placeable>(createSampleStructures());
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

    const draw = () =>
      renderScene(
        ctx,
        camera(),
        viewport,
        palette,
        world.scenes(),
        world.selectionBounds(),
      );
    const frames = createFrameScheduler(
      draw,
      (cb) => requestAnimationFrame(cb),
      (id) => cancelAnimationFrame(id),
    );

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
      setCamera: (next) => {
        layout = { ...layout, camera: next };
        frames.request();
      },
      // What a press grabs is decided by grabOnPress (mouse: anything;
      // touch and pen: only the selection; placing: nothing). The rest pan.
      startDrag: (screen, pointerType) => {
        const hit = grabOnPress({
          hit: pickAt(screen, pointerType === 'mouse'),
          selected: world.selected,
          pointerType,
          placing: props.current.placing !== null,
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
      cursorAt: (screen) => {
        if (props.current.placing) return 'crosshair';
        return pickAt(screen) ? 'move' : null;
      },
    });

    return () => {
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
