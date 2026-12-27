import { describe, expect, it } from 'vitest';

import { identityKey } from './identity';

describe('identityKey', () => {
  it('gives the same object the same key every time', () => {
    const a = {};
    expect(identityKey(a)).toBe(identityKey(a));
  });

  it('gives different objects different keys, even when they look alike', () => {
    expect(identityKey({ x: 1 })).not.toBe(identityKey({ x: 1 }));
  });

  it('returns a string usable as a React key', () => {
    expect(typeof identityKey({})).toBe('string');
  });
});
