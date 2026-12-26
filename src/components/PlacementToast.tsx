import { useState } from 'react';

import { Toast } from '#components/Toast';

type PlacementToastProps = {
  /** What to say; null hides it. */
  text: string | null;
  onCancel: () => void;
  /**
   * `inline`: at the bottom of the open sidebar, growing its own room.
   * `top`: floating at the top centre of the screen.
   */
  position: 'inline' | 'top';
};

/**
 * The theme toast shown while a structure is being placed; its dismiss
 * button cancels (keyboards also have Escape).
 *
 * It stays mounted and animates in and out rather than mounting and
 * unmounting: the status region exists before the first message (or screen
 * readers miss it), and the text stays put while it fades out.
 */
export function PlacementToast({
  text,
  onCancel,
  position,
}: PlacementToastProps) {
  // The last text shown, so it doesn't vanish mid-fade.
  const [last, setLast] = useState(text);
  if (text && text !== last) setLast(text);
  const shown = text ?? last;
  const visible = text !== null;

  const toast = shown && (
    <Toast
      status="info"
      text={shown}
      onDismiss={onCancel}
      dismissLabel="Cancel placing"
    />
  );

  if (position === 'inline') {
    // Rows from 0fr to 1fr animate the height, so the panel gains room for
    // the toast as it appears and gives it back as it goes.
    return (
      <div
        role="status"
        inert={!visible}
        className={`grid transition-[grid-template-rows,opacity] duration-250 ease-silk motion-reduce:transition-none ${
          visible ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="pt-3">{toast}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center"
    >
      <div
        inert={!visible}
        className={`w-full max-w-md transition-[opacity,translate,visibility] duration-250 ease-silk motion-reduce:transition-none ${
          visible ? 'pointer-events-auto' : 'invisible -translate-y-4 opacity-0'
        }`}
      >
        {toast}
      </div>
    </div>
  );
}
