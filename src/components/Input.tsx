import type { ComponentProps } from 'react';

// From the theme (celestial-theme Input). iOS zooms the page when a field
// under 16px is focused, so touch gets the larger size.
const TEXT = 'font-code text-sm pointer-coarse:text-base';

const VARIANTS = {
  /** The theme's boxed field. */
  box: `field rounded-lg px-3 ${TEXT}`,
  /**
   * Only a bottom border, like a blank to fill in: for inputs inside a
   * sentence. On focus the line thickens to 2px in the ring colour, since a
   * colour change alone on a hairline is easy to miss. The second pixel is an
   * inset shadow, not a wider border, so the text (and the sentence lined up
   * on its baseline) doesn't shift. An input marked invalid draws its line
   * in the danger colour.
   */
  underline: `border-b border-input bg-transparent px-1 pt-1 transition-colors outline-none focus-visible:border-ring focus-visible:shadow-[inset_0_-1px_0_var(--color-ring)] aria-invalid:border-danger aria-invalid:focus-visible:border-danger aria-invalid:focus-visible:shadow-[inset_0_-1px_0_var(--color-danger)] ${TEXT}`,
};

type InputProps = ComponentProps<'input'> & { variant?: keyof typeof VARIANTS };

/**
 * A text input. Full width unless `className` sets a width: the width lives
 * only in the default className, so a caller's `w-*` never fights it.
 */
export function Input({
  variant = 'box',
  className = 'w-full',
  ...props
}: InputProps) {
  return (
    <input
      type="text"
      className={`h-10 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
