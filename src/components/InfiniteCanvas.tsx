import { useEffect, useRef } from 'react';

import type { Camera } from '../canvas/camera';
import { createFrameScheduler } from '../canvas/frameScheduler';
import { attachGestures } from '../canvas/gestures';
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

const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };

/**
 * Full-size pannable, zoomable canvas. All state lives in this effect, not in
 * React, so gestures never re-render; the logic is in src/canvas/.
 */
export function InfiniteCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
    // Static for now; once structures change, lay them out again on change.
    const scenes = createSampleStructures().map((s) => s.layout());

    const draw = () => renderScene(ctx, camera(), viewport, palette, scenes);
    const frames = createFrameScheduler(
      draw,
      (cb) => requestAnimationFrame(cb),
      (id) => cancelAnimationFrame(id),
    );

    const resize = new ResizeObserver(([entry]) => {
      viewport = measure(entry, devicePixelRatio);
      layout = applyResize(layout, viewport);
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
      className="block h-full w-full cursor-grab touch-none select-none [-webkit-touch-callout:none]"
    />
  );
}
