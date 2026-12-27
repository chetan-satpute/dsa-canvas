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
   * colour change alone on a hairline is easy to miss.
   */
  underline: `border-b border-input bg-transparent px-1 pt-1 transition-colors outline-none focus-visible:border-b-2 focus-visible:border-ring ${TEXT}`,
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
