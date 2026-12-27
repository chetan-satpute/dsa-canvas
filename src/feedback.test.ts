import { describe, expect, it } from 'vitest';

import { FEEDBACK_URL, feedbackUrl } from './feedback';

describe('feedbackUrl', () => {
  it("opens a new discussion in the repo's category", () => {
    const url = new URL(feedbackUrl('someone/app', 'ideas'));
    expect(url.origin).toBe('https://github.com');
    expect(url.pathname).toBe('/someone/app/discussions/new');
    expect(url.searchParams.get('category')).toBe('ideas');
  });

  it('pre-fills nothing: the category form asks the questions', () => {
    const url = new URL(feedbackUrl('someone/app', 'ideas'));
    expect([...url.searchParams.keys()]).toEqual(['category']);
  });
});

describe('FEEDBACK_URL', () => {
  it("points at this app's Feedback discussions", () => {
    const url = new URL(FEEDBACK_URL);
    expect(url.pathname).toBe('/chetan-satpute/dsa-canvas/discussions/new');
    expect(url.searchParams.get('category')).toBe('feedback');
  });
});
