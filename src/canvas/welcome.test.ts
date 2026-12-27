import { describe, expect, it } from 'vitest';

import { font, NIGHT_PALETTE as p } from './style/palette';
import { createFakeContext } from './testing/fakeContext';
import {
  drawWelcome,
  layoutWelcome,
  WELCOME_FADE_MS,
  WELCOME_MAX_WIDTH,
  welcomeAlpha,
  welcomeLines,
} from './welcome';

/** Ubuntu Mono is monospaced: every character is half the font size wide. */
const widthOf = (text: string, size: number) => text.length * size * 0.5;

describe('welcomeLines', () => {
  it.each([true, false])(
    'opens with the title and a tagline (touch: %s)',
    (touch) => {
      const lines = welcomeLines(touch);
      expect(lines[0]).toEqual({ text: 'DSA Canvas', role: 'title' });
      expect(lines[1].role).toBe('tagline');
    },
  );

  it('says tap on touch screens and click elsewhere', () => {
    const touch = welcomeLines(true)
      .map((l) => l.text)
      .join('\n');
    const mouse = welcomeLines(false)
      .map((l) => l.text)
      .join('\n');
    expect(touch).toMatch(/tap/i);
    expect(touch).not.toMatch(/click/i);
    expect(mouse).toMatch(/click/i);
    expect(mouse).not.toMatch(/tap/i);
  });

  it('explains how to start, then how to move around', () => {
    for (const touch of [true, false]) {
      const roles = welcomeLines(touch).map((l) => l.role);
      expect(roles.slice(2)).toEqual(['step', 'step', 'hint']);
    }
    expect(welcomeLines(true).at(-1)!.text).toMatch(/pinch/);
    expect(welcomeLines(false).at(-1)!.text).toMatch(/scroll/);
  });
});

describe('layoutWelcome', () => {
  it.each([true, false])('fits every line on a phone (touch: %s)', (touch) => {
    for (const line of layoutWelcome(welcomeLines(touch))) {
      expect(widthOf(line.text, line.size)).toBeLessThanOrEqual(
        WELCOME_MAX_WIDTH,
      );
    }
  });

  it('stacks the lines top to bottom, centred on the origin', () => {
    const laid = layoutWelcome(welcomeLines(false));
    const ys = laid.map((l) => l.y);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    const top = laid[0].y - laid[0].size / 2;
    const last = laid.at(-1)!;
    const bottom = last.y + last.size / 2;
    expect(top + bottom).toBeCloseTo(0);
  });

  it('makes the title the biggest line', () => {
    const [title, ...rest] = layoutWelcome(welcomeLines(true));
    for (const line of rest) expect(line.size).toBeLessThan(title.size);
  });

  it('lays out nothing for no lines', () => {
    expect(layoutWelcome([])).toEqual([]);
  });
});

describe('drawWelcome', () => {
  const draw = (alpha: number) => {
    const fake = createFakeContext();
    drawWelcome(fake.ctx, welcomeLines(false), p, alpha);
    return fake;
  };

  it('writes each line centred on x = 0, in Ubuntu Mono', () => {
    const fake = draw(1);
    const laid = layoutWelcome(welcomeLines(false));
    expect(fake.named('fillText').map((c) => c.args.slice(0, 3))).toEqual(
      laid.map((l) => [l.text, 0, l.y]),
    );
    expect(fake.named('set font').map((c) => c.args[0])).toEqual(
      laid.map((l) => font(l.size)),
    );
    expect(fake.named('set textAlign').map((c) => c.args[0])).toContain(
      'center',
    );
  });

  it('puts the title in the foreground colour and the rest muted', () => {
    const colors = draw(1)
      .named('set fillStyle')
      .map((c) => c.args[0]);
    expect(colors[0]).toBe(p.foreground);
    expect(colors.slice(1).every((c) => c === p.muted || c === p.track)).toBe(
      true,
    );
  });

  it('draws at the given opacity, and leaves the context as it was', () => {
    const fake = draw(0.4);
    expect(fake.named('set globalAlpha').map((c) => c.args[0])).toEqual([0.4]);
    expect(fake.named('save')).toHaveLength(1);
    expect(fake.named('restore')).toHaveLength(1);
  });

  it('draws nothing once fully faded', () => {
    expect(draw(0).calls).toEqual([]);
  });
});

describe('welcomeAlpha', () => {
  it('is fully shown or hidden when nothing has changed', () => {
    expect(welcomeAlpha(true, -Infinity, 0)).toBe(1);
    expect(welcomeAlpha(false, -Infinity, 0)).toBe(0);
  });

  it('fades out over WELCOME_FADE_MS once hidden', () => {
    expect(welcomeAlpha(false, 1000, 1000)).toBe(1);
    expect(welcomeAlpha(false, 1000, 1000 + WELCOME_FADE_MS / 2)).toBe(0.5);
    expect(welcomeAlpha(false, 1000, 1000 + WELCOME_FADE_MS)).toBe(0);
    expect(welcomeAlpha(false, 1000, 1000 + WELCOME_FADE_MS * 3)).toBe(0);
  });

  it('fades back in once shown again', () => {
    expect(welcomeAlpha(true, 1000, 1000)).toBe(0);
    expect(welcomeAlpha(true, 1000, 1000 + WELCOME_FADE_MS)).toBe(1);
  });

  it('jumps straight there with no fade time (reduced motion)', () => {
    expect(welcomeAlpha(false, 1000, 1000, 0)).toBe(0);
    expect(welcomeAlpha(true, 1000, 1000, 0)).toBe(1);
  });
});
