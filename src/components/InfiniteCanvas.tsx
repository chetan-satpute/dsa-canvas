import { useEffect, useRef } from 'react';

import type { Camera } from '../canvas/camera';
import { createFrameScheduler } from '../canvas/frameScheduler';
import { attachGestures } from '../canvas/gestures';
import { renderScene, type SceneColors } from '../canvas/renderScene';
import {
  applyResize,
  INITIAL_LAYOUT,
  type Layout,
  measure,
  type Measured,
} from '../canvas/viewport';

const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };

function readColors(el: Element): SceneColors {
  const style = getComputedStyle(el);
  const read = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    background: read('--background', '#0b0d17'),
    grid: read('--border', '#2a2f45'),
    marker: read('--primary', '#6c8cff'),
  };
}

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
    const colors = readColors(canvas);
    const camera = () => layout.camera ?? DEFAULT_CAMERA;

    const draw = () => renderScene(ctx, camera(), viewport, colors);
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

    const detach = attachGestures(canvas, {
      getCamera: camera,
      setCamera: (next) => {
        layout = { ...layout, camera: next };
        frames.request();
      },
    });

    return () => {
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
