import { describe, expect, it } from 'vitest';

import { font, NIGHT_PALETTE, PALETTE_ROLES, readPalette } from './palette';

describe('readPalette', () => {
  it('reads every entry from its CSS role, trimmed', () => {
    const values = Object.fromEntries(
      Object.values(PALETTE_ROLES).map((role) => [role, ` value-of${role} `]),
    );
    const palette = readPalette((name) => values[name] ?? '');
    expect(palette.active).toBe('value-of--ring');
    expect(palette.background).toBe('value-of--background');
    expect(palette.removed).toBe('value-of--danger');
  });

  it('falls back for roles that are missing or empty', () => {
    const palette = readPalette((name) => (name === '--ring' ? 'blue' : '  '));
    expect(palette.active).toBe('blue');
    expect(palette.background).toBe(NIGHT_PALETTE.background);
  });

  it('maps algorithm states to distinct theme roles', () => {
    const roles = ['active', 'visited', 'comparing', 'removed'] as const;
    const mapped = roles.map((r) => PALETTE_ROLES[r]);
    expect(new Set(mapped).size).toBe(roles.length);
  });
});

describe('font', () => {
  it('builds an Ubuntu Mono canvas font string', () => {
    expect(font(18)).toBe("400 18px 'Ubuntu Mono', ui-monospace, monospace");
  });
});

describe('readPalette, fallbacks', () => {
  it('fills missing roles from a custom fallback without changing it', () => {
    const dawn = { ...NIGHT_PALETTE, background: 'dawn-bg' };
    const copy = { ...dawn };
    const palette = readPalette(
      (name) => (name === '--ring' ? 'ring' : ''),
      dawn,
    );
    expect(palette.background).toBe('dawn-bg');
    expect(palette.active).toBe('ring');
    expect(dawn).toEqual(copy);
  });

  it('treats an undefined value as missing', () => {
    const palette = readPalette(() => undefined as unknown as string);
    expect(palette).toEqual(NIGHT_PALETTE);
  });
});
