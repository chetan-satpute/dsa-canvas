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

describe('attachGestures: dragging, taps and hover', () => {
  function setupWith(
    handlers: {
      startDrag?: (p: { x: number; y: number }) => boolean;
    } = {},
  ) {
    const listeners = new Map<string, (e: object) => void>();
    const el = {
      style: { cursor: '' },
      clientWidth: 1200,
      clientHeight: 800,
      getBoundingClientRect: () => ({ left: 10, top: 20 }),
      setPointerCapture: vi.fn(),
      addEventListener: vi.fn((type: string, fn: (e: object) => void) => {
        listeners.set(type, fn);
      }),
      removeEventListener: vi.fn(),
    };
    const state = { camera: { x: 0, y: 0, zoom: 1 } };
    const calls = {
      startDrag: [] as { x: number; y: number }[],
      drag: [] as [number, number][],
      endDrag: 0,
      tap: [] as { x: number; y: number }[],
      setCamera: 0,
    };
    attachGestures(el as unknown as HTMLElement, {
      getCamera: () => state.camera,
      setCamera: (next) => {
        calls.setCamera++;
        state.camera = next;
      },
      startDrag: (p) => {
        calls.startDrag.push(p);
        return handlers.startDrag ? handlers.startDrag(p) : false;
      },
      drag: (dx, dy) => calls.drag.push([dx, dy]),
      endDrag: () => calls.endDrag++,
      tap: (p) => calls.tap.push(p),
      cursorAt: (p) => (p.x < 100 ? 'move' : null),
    });
    const pointer = (
      type: string,
      pointerId: number,
      clientX: number,
      clientY: number,
      extra: object = {},
    ) =>
      listeners.get(type)?.({
        pointerId,
        clientX,
        clientY,
        pointerType: 'touch',
        button: 0,
        preventDefault: vi.fn(),
        ...extra,
      });
    return { el, state, calls, pointer };
  }

  const onItem = () => true;

  it('asks to drag at the press point in element coordinates', () => {
    const t = setupWith();
    t.pointer('pointerdown', 1, 110, 120);
    expect(t.calls.startDrag).toEqual([{ x: 100, y: 100 }]);
  });

  it('drags instead of panning when the press lands on an item', () => {
    const t = setupWith({ startDrag: onItem });
    t.pointer('pointerdown', 1, 110, 120);
    t.pointer('pointermove', 1, 130, 110);
    t.pointer('pointermove', 1, 131, 110);
    expect(t.calls.drag).toEqual([
      [20, -10],
      [1, 0],
    ]);
    expect(t.calls.setCamera).toBe(0);
    t.pointer('pointerup', 1, 131, 110);
    expect(t.calls.endDrag).toBe(1);
    expect(t.calls.tap).toEqual([]);
  });

  it('pans when the press misses every item', () => {
    const t = setupWith();
    t.pointer('pointerdown', 1, 110, 120);
    t.pointer('pointermove', 1, 130, 120);
    expect(t.calls.drag).toEqual([]);
    expect(t.state.camera.x).toBe(-20);
  });

  it('never asks to drag with the middle or right mouse button', () => {
    const t = setupWith({ startDrag: onItem });
    t.pointer('pointerdown', 1, 110, 120, { pointerType: 'mouse', button: 1 });
    t.pointer('pointermove', 1, 130, 120, { pointerType: 'mouse' });
    expect(t.calls.startDrag).toEqual([]);
    expect(t.state.camera.x).toBe(-20); // the middle button pans
    t.pointer('pointerup', 1, 130, 120, { pointerType: 'mouse' });
    t.pointer('pointerdown', 2, 110, 120, { pointerType: 'mouse', button: 2 });
    expect(t.calls.startDrag).toEqual([]);
  });

  it('asks to drag with the left mouse button and a pen', () => {
    const t = setupWith();
    t.pointer('pointerdown', 1, 10, 20, { pointerType: 'mouse', button: 0 });
    t.pointer('pointerup', 1, 10, 20, { pointerType: 'mouse' });
    t.pointer('pointerdown', 2, 10, 20, { pointerType: 'pen' });
    expect(t.calls.startDrag).toHaveLength(2);
  });

  it('reports a tap in element coordinates for a press that barely moved', () => {
    const t = setupWith();
    t.pointer('pointerdown', 1, 110, 120);
    t.pointer('pointermove', 1, 111, 121);
    t.pointer('pointerup', 1, 111, 121);
    expect(t.calls.tap).toEqual([{ x: 100, y: 100 }]);
  });

  it('reports no tap after a real pan', () => {
    const t = setupWith();
    t.pointer('pointerdown', 1, 110, 120);
    t.pointer('pointermove', 1, 160, 120);
    t.pointer('pointerup', 1, 160, 120);
    expect(t.calls.tap).toEqual([]);
  });

  it('ends a drag when a second finger turns it into a pinch', () => {
    const t = setupWith({ startDrag: onItem });
    t.pointer('pointerdown', 1, 110, 120);
    t.pointer('pointerdown', 2, 210, 120);
    expect(t.calls.endDrag).toBe(1);
    t.pointer('pointermove', 2, 310, 120);
    expect(t.calls.drag).toEqual([]);
    expect(t.state.camera.zoom).toBeCloseTo(2, 10);
    t.pointer('pointerup', 2, 310, 120);
    t.pointer('pointerup', 1, 110, 120);
    expect(t.calls.endDrag).toBe(1);
    expect(t.calls.tap).toEqual([]);
  });

  it('ends a drag on pointercancel', () => {
    const t = setupWith({ startDrag: onItem });
    t.pointer('pointerdown', 1, 110, 120);
    t.pointer('pointermove', 1, 150, 120);
    t.pointer('pointercancel', 1, 150, 120);
    expect(t.calls.endDrag).toBe(1);
  });

  it('shows the hover cursor for a mouse with no button down', () => {
    const t = setupWith();
    t.pointer('pointermove', 1, 60, 50, { pointerType: 'mouse' }); // local x 50
    expect(t.el.style.cursor).toBe('move');
    t.pointer('pointermove', 1, 310, 50, { pointerType: 'mouse' }); // local x 300
    expect(t.el.style.cursor).toBe('');
  });

  it('does not change the cursor on touch hover or while pressed', () => {
    const t = setupWith();
    t.pointer('pointermove', 1, 60, 50); // touch: no hover
    expect(t.el.style.cursor).toBe('');
    t.pointer('pointerdown', 2, 60, 50, { pointerType: 'mouse', button: 0 });
    t.pointer('pointermove', 2, 61, 50, { pointerType: 'mouse' });
    expect(t.el.style.cursor).toBe('grabbing');
  });
});

describe('attachGestures: code-review fixes', () => {
  function setupFix(onItem = false) {
    const listeners = new Map<string, (e: object) => void>();
    const el = {
      style: { cursor: '' },
      clientWidth: 1200,
      clientHeight: 800,
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      setPointerCapture: vi.fn(),
      addEventListener: vi.fn((type: string, fn: (e: object) => void) => {
        listeners.set(type, fn);
      }),
      removeEventListener: vi.fn(),
    };
    const calls = { tap: 0, setCamera: 0, drag: 0 };
    attachGestures(el as unknown as HTMLElement, {
      getCamera: () => ({ x: 0, y: 0, zoom: 1 }),
      setCamera: () => calls.setCamera++,
      startDrag: () => onItem,
      drag: () => calls.drag++,
      tap: () => calls.tap++,
    });
    const fire = (type: string, props: object) => {
      const event = {
        preventDefault: vi.fn(),
        pointerType: 'touch',
        button: 0,
        ...props,
      };
      listeners.get(type)?.(event);
      return event;
    };
    return { calls, fire };
  }

  it.each(['pointercancel', 'lostpointercapture'])(
    'does not tap when the pointer ends with %s',
    (type) => {
      const t = setupFix();
      t.fire('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 });
      t.fire(type, { pointerId: 1, clientX: 50, clientY: 50 });
      expect(t.calls.tap).toBe(0);
    },
  );

  it('does not tap for a middle-button click', () => {
    const t = setupFix();
    t.fire('pointerdown', {
      pointerId: 1,
      clientX: 50,
      clientY: 50,
      pointerType: 'mouse',
      button: 1,
    });
    t.fire('pointerup', {
      pointerId: 1,
      clientX: 50,
      clientY: 50,
      pointerType: 'mouse',
      button: 1,
    });
    expect(t.calls.tap).toBe(0);
  });

  it('still taps for a left click', () => {
    const t = setupFix();
    t.fire('pointerdown', {
      pointerId: 1,
      clientX: 50,
      clientY: 50,
      pointerType: 'mouse',
      button: 0,
    });
    t.fire('pointerup', {
      pointerId: 1,
      clientX: 50,
      clientY: 50,
      pointerType: 'mouse',
      button: 0,
    });
    expect(t.calls.tap).toBe(1);
  });

  it('ignores the wheel while dragging, but still blocks page scroll', () => {
    const t = setupFix(true);
    t.fire('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 });
    const wheel = t.fire('wheel', {
      deltaX: 0,
      deltaY: 100,
      deltaMode: 0,
      clientX: 50,
      clientY: 50,
    });
    expect(t.calls.setCamera).toBe(0);
    expect(wheel.preventDefault).toHaveBeenCalled();
  });

  it('ignores a Safari pinch while dragging', () => {
    const t = setupFix(true);
    t.fire('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 });
    t.fire('gesturestart', {});
    t.fire('gesturechange', { scale: 2, clientX: 50, clientY: 50 });
    expect(t.calls.setCamera).toBe(0);
  });

  it('uses the wheel again once the drag ends', () => {
    const t = setupFix(true);
    t.fire('pointerdown', { pointerId: 1, clientX: 50, clientY: 50 });
    t.fire('pointerup', { pointerId: 1, clientX: 50, clientY: 50 });
    t.fire('wheel', {
      deltaX: 0,
      deltaY: 100,
      deltaMode: 0,
      clientX: 50,
      clientY: 50,
    });
    expect(t.calls.setCamera).toBe(1);
  });
});

describe('attachGestures: tap slop by input', () => {
  function setupTap() {
    const listeners = new Map<string, (e: object) => void>();
    const el = {
      style: { cursor: '' },
      clientWidth: 1200,
      clientHeight: 800,
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      setPointerCapture: vi.fn(),
      addEventListener: vi.fn((type: string, fn: (e: object) => void) => {
        listeners.set(type, fn);
      }),
      removeEventListener: vi.fn(),
    };
    const taps: unknown[] = [];
    attachGestures(el as unknown as HTMLElement, {
      getCamera: () => ({ x: 0, y: 0, zoom: 1 }),
      setCamera: () => {},
      tap: (p) => taps.push(p),
    });
    const fire = (type: string, x: number, pointerType: string) =>
      listeners.get(type)?.({
        pointerId: 1,
        clientX: x,
        clientY: 50,
        pointerType,
        button: 0,
        preventDefault: vi.fn(),
      });
    return { taps, fire };
  }

  it('lets a finger stray 8px and still tap', () => {
    const t = setupTap();
    t.fire('pointerdown', 50, 'touch');
    t.fire('pointermove', 58, 'touch');
    t.fire('pointerup', 58, 'touch');
    expect(t.taps).toHaveLength(1);
  });

  it('does not let a mouse stray 8px and still tap', () => {
    const t = setupTap();
    t.fire('pointerdown', 50, 'mouse');
    t.fire('pointermove', 58, 'mouse');
    t.fire('pointerup', 58, 'mouse');
    expect(t.taps).toHaveLength(0);
  });
});

describe('attachGestures: pointer type for dragging', () => {
  it('tells startDrag which kind of pointer pressed', () => {
    const listeners = new Map<string, (e: object) => void>();
    const el = {
      style: { cursor: '' },
      clientWidth: 1200,
      clientHeight: 800,
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      setPointerCapture: vi.fn(),
      addEventListener: vi.fn((type: string, fn: (e: object) => void) => {
        listeners.set(type, fn);
      }),
      removeEventListener: vi.fn(),
    };
    const seen: string[] = [];
    attachGestures(el as unknown as HTMLElement, {
      getCamera: () => ({ x: 0, y: 0, zoom: 1 }),
      setCamera: () => {},
      startDrag: (_p, pointerType) => {
        seen.push(pointerType);
        return false;
      },
    });
    for (const [id, pointerType] of [
      [1, 'touch'],
      [2, 'pen'],
      [3, 'mouse'],
    ] as const) {
      listeners.get('pointerdown')?.({
        pointerId: id,
        clientX: 0,
        clientY: 0,
        pointerType,
        button: 0,
        preventDefault: vi.fn(),
      });
      listeners.get('pointerup')?.({
        pointerId: id,
        clientX: 0,
        clientY: 0,
        pointerType,
        button: 0,
        preventDefault: vi.fn(),
      });
    }
    expect(seen).toEqual(['touch', 'pen', 'mouse']);
  });
});
