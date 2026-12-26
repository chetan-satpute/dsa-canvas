export type FrameScheduler = {
  /** Draws on the next frame; extra requests before it runs are merged. */
  request: () => void;
  /** Drops a queued frame, e.g. on unmount. */
  cancel: () => void;
};

/**
 * On-demand rendering: nothing runs at rest, and any number of requests in
 * one display frame give a single draw. `raf`/`caf` are injected for tests.
 */
export function createFrameScheduler(
  render: () => void,
  raf: (cb: FrameRequestCallback) => number,
  caf: (id: number) => void,
): FrameScheduler {
  let frameId: number | null = null;
  return {
    request() {
      if (frameId !== null) return;
      frameId = raf(() => {
        frameId = null;
        render();
      });
    },
    cancel() {
      if (frameId === null) return;
      caf(frameId);
      frameId = null;
    },
  };
}
