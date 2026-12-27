type PressContext<T> = {
  /** What's under the press, if anything. */
  hit: T | null;
  selected: T | null;
  /** The PointerEvent's pointerType: 'mouse', 'touch' or 'pen'. */
  pointerType: string;
  /** Whether a structure is waiting to be placed by a tap. */
  placing: boolean;
  /** The selection can't change (an algorithm is running on it). */
  locked?: boolean;
};

/**
 * What a press grabs to drag, or null to pan instead.
 *
 * A mouse grabs whatever it presses (and selects it). Touch and pen grab only
 * the item that's already selected: tap to select, then drag. Otherwise one
 * finger on a structure that fills a phone screen would leave nowhere to pan
 * from. While placing, nothing is grabbed, so every press can become a tap.
 * While the selection is locked, only the selected item can be grabbed.
 */
export function grabOnPress<T>({
  hit,
  selected,
  pointerType,
  placing,
  locked = false,
}: PressContext<T>): T | null {
  if (placing || hit === null) return null;
  if (locked && hit !== selected) return null;
  if (pointerType !== 'mouse' && hit !== selected) return null;
  return hit;
}
