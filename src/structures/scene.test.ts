import { describe, expect, it } from 'vitest';

import {
  displayValue,
  labelExtent,
  nodeBounds,
  sceneBounds,
  type SceneNode,
} from './scene';

const node = (
  x: number,
  above: string[] = [],
  below: string[] = [],
): SceneNode => ({
  id: `n${x}`,
  center: { x, y: 0 },
  value: '1',
  state: 'default',
  above,
  below,
});

describe('displayValue', () => {
  it('keeps null missing and turns the rest into text', () => {
    expect(displayValue(null)).toBeNull();
    expect(displayValue(0)).toBe('0');
    expect(displayValue('')).toBe('');
  });
});

describe('labelExtent', () => {
  it('is the gap plus one line height per label, or nothing', () => {
    expect(labelExtent(0)).toBe(0);
    expect(labelExtent(1)).toBe(8 + 17);
    expect(labelExtent(3)).toBe(8 + 51);
  });
});

describe('nodeBounds', () => {
  it('is the node rect without labels', () => {
    expect(nodeBounds(node(0))).toEqual({ x: -48, y: -24, w: 96, h: 48 });
  });

  it('grows up for labels above and down for labels below', () => {
    expect(nodeBounds(node(0, ['i', 'j'], ['0']))).toEqual({
      x: -48,
      y: -24 - (8 + 34),
      w: 96,
      h: 48 + (8 + 34) + (8 + 17),
    });
  });

  it('ignores empty labels, as drawLabels does', () => {
    expect(nodeBounds(node(0, ['', 'i']))).toEqual(nodeBounds(node(0, ['i'])));
    expect(nodeBounds(node(0, ['']))).toEqual(nodeBounds(node(0)));
  });
});

describe('sceneBounds', () => {
  it('is null for an empty scene', () => {
    expect(sceneBounds({ nodes: [], edges: [] })).toBeNull();
  });

  it('holds every node and its labels', () => {
    const b = sceneBounds({
      nodes: [node(0, ['head']), node(200, [], ['1'])],
      edges: [],
    });
    expect(b).toEqual({ x: -48, y: -24 - 25, w: 296, h: 48 + 25 + 25 });
  });
});
