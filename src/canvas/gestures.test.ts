import { describe, expect, it, vi } from 'vitest';

import { type Camera, screenToWorld, worldToScreen } from './camera';
import { attachGestures } from './gestures';

type Handler = (e: object) => void;

/** Just enough of an HTMLElement for attachGestures, at page offset (10, 20). */
function setup(camera: Camera = { x: 0, y: 0, zoom: 1 }) {
  const handlers = new Map<string, Handler>();
  const el = {
    style: { cursor: '' },
    clientWidth: 1200,
    clientHeight: 800,
    getBoundingClientRect: () => ({ left: 10, top: 20 }),
    setPointerCapture: vi.fn(),
    addEventListener: vi.fn(
      (type: string, fn: Handler, options?: AddEventListenerOptions) => {
        void options; // recorded by the mock, read in a test below
        handlers.set(type, fn);
      },
    ),
    removeEventListener: vi.fn((type: string) => handlers.delete(type)),
  };
  const state = { camera };
  const detach = attachGestures(el as unknown as HTMLElement, {
    getCamera: () => state.camera,
    setCamera: (next) => (state.camera = next),
  });

  const fire = (type: string, props: object = {}) => {
    const event = { preventDefault: vi.fn(), ...props };
    handlers.get(type)?.(event);
    return event;
  };
  const pointer = (
    type: string,
    pointerId: number,
    clientX: number,
    clientY: number,
    extra: object = {},
  ) =>
    fire(type, {
      pointerId,
      clientX,
      clientY,
      pointerType: 'touch',
      button: 0,
      ...extra,
    });

  return { el, state, handlers, detach, fire, pointer };
}

describe('attachGestures', () => {
  describe('pointers', () => {
    it('pans with one pointer', () => {
      const t = setup();
      t.pointer('pointerdown', 1, 110, 120);
      t.pointer('pointermove', 1, 150, 100);
      expect(t.state.camera).toEqual({ x: -40, y: 20, zoom: 1 });
      expect(t.el.setPointerCapture).toHaveBeenCalledWith(1);
    });

    it('shows a grabbing cursor while any pointer is down', () => {
      const t = setup();
      t.pointer('pointerdown', 1, 0, 0);
      t.pointer('pointerdown', 2, 50, 0);
      t.pointer('pointerdown', 3, 90, 0); // ignored
      t.pointer('pointerup', 3, 90, 0); // unknown: must not reset the cursor
      t.pointer('pointerup', 1, 0, 0);
      expect(t.el.style.cursor).toBe('grabbing');
      t.pointer('pointercancel', 2, 50, 0);
      expect(t.el.style.cursor).toBe('');
    });

    it('ignores a third pointer', () => {
      const t = setup();
      t.pointer('pointerdown', 1, 0, 0);
      t.pointer('pointerdown', 2, 100, 0);
      const before = t.state.camera;
      t.pointer('pointerdown', 3, 200, 0);
      t.pointer('pointermove', 3, 400, 300);
      expect(t.state.camera).toBe(before);
    });

    it('ignores the right mouse button', () => {
      const t = setup();
      t.pointer('pointerdown', 1, 0, 0, { pointerType: 'mouse', button: 2 });
      t.pointer('pointermove', 1, 50, 50, { pointerType: 'mouse' });
      expect(t.state.camera).toEqual({ x: 0, y: 0, zoom: 1 });
      expect(t.el.style.cursor).toBe('');
    });

    it('pans with the middle mouse button and stops autoscroll', () => {
      const t = setup();
      const down = t.pointer('pointerdown', 1, 0, 0, {
        pointerType: 'mouse',
        button: 1,
      });
      expect(down.preventDefault).toHaveBeenCalled();
      t.pointer('pointermove', 1, 30, 0, { pointerType: 'mouse' });
      expect(t.state.camera.x).toBe(-30);
    });

    it('still tracks the pointer when capture fails', () => {
      const t = setup();
      t.el.setPointerCapture.mockImplementation(() => {
        throw new Error('NotFoundError');
      });
      t.pointer('pointerdown', 1, 0, 0);
      t.pointer('pointermove', 1, 30, 0);
      expect(t.state.camera.x).toBe(-30);
    });

    it('resumes panning without a jump after a pinch is cancelled', () => {
      const t = setup();
      t.pointer('pointerdown', 1, 110, 120);
      t.pointer('pointerdown', 2, 210, 120);
      t.pointer('pointermove', 2, 310, 120);
      t.pointer('pointercancel', 2, 310, 120);
      const pinched = t.state.camera;
      t.pointer('pointermove', 1, 115, 120);
      expect(t.state.camera.x).toBeCloseTo(pinched.x - 5 / pinched.zoom, 10);
      expect(t.state.camera.zoom).toBe(pinched.zoom);
    });
  });

  describe('wheel', () => {
    it('scrolls content up for a positive deltaY and blocks page scroll', () => {
      const t = setup({ x: 0, y: 0, zoom: 2 });
      const e = t.fire('wheel', { deltaX: 0, deltaY: 100, deltaMode: 0 });
      expect(e.preventDefault).toHaveBeenCalled();
      expect(t.state.camera).toEqual({ x: 0, y: 50, zoom: 2 });
    });

    it('zooms about the cursor in element coordinates with Ctrl', () => {
      const t = setup();
      const before = t.state.camera;
      t.fire('wheel', {
        deltaY: -10,
        deltaMode: 0,
        clientX: 110,
        clientY: 220,
        ctrlKey: true,
      });
      const anchor = { x: 100, y: 200 };
      const p = worldToScreen(t.state.camera, screenToWorld(before, anchor));
      expect(p.x).toBeCloseTo(100, 10);
      expect(p.y).toBeCloseTo(200, 10);
      expect(t.state.camera.zoom).toBeGreaterThan(1);
    });

    it('uses the element size for page-mode deltas', () => {
      const t = setup();
      t.fire('wheel', { deltaX: 1, deltaY: 1, deltaMode: 2 });
      expect(t.state.camera).toEqual({ x: 1200, y: 800, zoom: 1 });
    });
  });

  describe('Safari gestures', () => {
    it('zooms by the change in scale and blocks page zoom', () => {
      const t = setup();
      t.fire('gesturestart');
      const e = t.fire('gesturechange', { scale: 2, clientX: 10, clientY: 20 });
      expect(e.preventDefault).toHaveBeenCalled();
      expect(t.state.camera.zoom).toBeCloseTo(2, 10);
      t.fire('gesturechange', { scale: 3, clientX: 10, clientY: 20 });
      expect(t.state.camera.zoom).toBeCloseTo(3, 10);
    });

    it('leaves a pinch to the pointers, then resumes without a jump', () => {
      const t = setup();
      t.pointer('pointerdown', 1, 0, 0);
      t.pointer('pointerdown', 2, 100, 0);
      t.fire('gesturestart');
      t.fire('gesturechange', { scale: 2, clientX: 10, clientY: 20 });
      expect(t.state.camera.zoom).toBe(1);
      t.pointer('pointerup', 2, 100, 0);
      t.fire('gesturechange', { scale: 2.1, clientX: 10, clientY: 20 });
      expect(t.state.camera.zoom).toBeCloseTo(1.05, 10);
    });

    it('resets the scale on each gesturestart', () => {
      const t = setup();
      t.fire('gesturestart');
      t.fire('gesturechange', { scale: 2, clientX: 10, clientY: 20 });
      t.fire('gesturestart');
      t.fire('gesturechange', { scale: 1.5, clientX: 10, clientY: 20 });
      expect(t.state.camera.zoom).toBeCloseTo(3, 10);
    });
  });

  it('blocks the context menu (long-press on touch)', () => {
    const t = setup();
    expect(t.fire('contextmenu').preventDefault).toHaveBeenCalled();
  });

  it('registers wheel and gesture listeners as non-passive', () => {
    const t = setup();
    for (const type of ['wheel', 'gesturestart', 'gesturechange']) {
      const call = t.el.addEventListener.mock.calls.find(
        ([name]) => name === type,
      );
      expect(call?.[2]).toEqual({ passive: false });
    }
  });

  it('removes every listener on detach', () => {
    const t = setup();
    expect(t.handlers.size).toBeGreaterThan(0);
    t.detach();
    expect(t.handlers.size).toBe(0);
    expect(t.el.removeEventListener).toHaveBeenCalledTimes(
      t.el.addEventListener.mock.calls.length,
    );
  });
});
