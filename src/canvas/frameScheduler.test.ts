import { describe, expect, it, vi } from 'vitest';

import { createFrameScheduler } from './frameScheduler';

/** A manual requestAnimationFrame: frames run only when `flush` is called. */
function fakeFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  const raf = vi.fn((cb: FrameRequestCallback) => {
    queue.set(nextId, cb);
    return nextId++;
  });
  const caf = vi.fn((id: number) => void queue.delete(id));
  const flush = () => {
    const pending = [...queue.values()];
    queue.clear();
    for (const cb of pending) cb(0);
  };
  return { raf, caf, flush, pending: () => queue.size };
}

describe('createFrameScheduler', () => {
  it('does nothing until a frame is requested', () => {
    const f = fakeFrames();
    const render = vi.fn();
    createFrameScheduler(render, f.raf, f.caf);
    expect(f.raf).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
  });

  it('merges many requests in one frame into one draw', () => {
    const f = fakeFrames();
    const render = vi.fn();
    const s = createFrameScheduler(render, f.raf, f.caf);
    for (let i = 0; i < 10; i++) s.request();
    expect(f.raf).toHaveBeenCalledTimes(1);
    f.flush();
    expect(render).toHaveBeenCalledTimes(1);
    expect(f.pending()).toBe(0);
  });

  it('schedules a new frame for a request after the last one ran', () => {
    const f = fakeFrames();
    const render = vi.fn();
    const s = createFrameScheduler(render, f.raf, f.caf);
    s.request();
    f.flush();
    s.request();
    f.flush();
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('lets render request the next frame', () => {
    const f = fakeFrames();
    let frames = 0;
    const s = createFrameScheduler(
      () => {
        if (++frames < 3) s.request();
      },
      f.raf,
      f.caf,
    );
    s.request();
    f.flush();
    f.flush();
    f.flush();
    expect(frames).toBe(3);
    expect(f.pending()).toBe(0);
  });

  it('cancels a queued frame', () => {
    const f = fakeFrames();
    const render = vi.fn();
    const s = createFrameScheduler(render, f.raf, f.caf);
    s.request();
    s.cancel();
    expect(f.caf).toHaveBeenCalledWith(1);
    f.flush();
    expect(render).not.toHaveBeenCalled();
    // A later request still works.
    s.request();
    f.flush();
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('does not call cancelAnimationFrame when nothing is queued', () => {
    const f = fakeFrames();
    const s = createFrameScheduler(vi.fn(), f.raf, f.caf);
    s.cancel();
    s.request();
    f.flush();
    s.cancel();
    expect(f.caf).not.toHaveBeenCalled();
  });
});
