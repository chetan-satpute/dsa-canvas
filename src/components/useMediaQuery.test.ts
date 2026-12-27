import { describe, expect, it } from 'vitest';

import css from '../index.css?raw';
import { WIDE_QUERY } from './useMediaQuery';

describe('WIDE_QUERY', () => {
  it('is the same query as the `wide:` variant the styles use', () => {
    expect(css).toContain(`@custom-variant wide (@media ${WIDE_QUERY});`);
  });

  it('has a `narrow:` variant that is exactly its opposite', () => {
    expect(css).toContain(
      `@custom-variant narrow (@media not all and ${WIDE_QUERY});`,
    );
  });

  it('needs landscape, so portrait tablets get the phone layout', () => {
    expect(WIDE_QUERY).toContain('(orientation: landscape)');
  });
});
