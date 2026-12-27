import { describe, expect, it } from 'vitest';

import { callSignature, defineCode, list, show } from './shared';

describe('defineCode', () => {
  const code = defineCode([
    ['', 'function f(array) {'],
    ['loop', '  while ('],
    ['loop', '    ready'],
    ['loop', '  ) {'],
    ['step', '    go();'],
    ['', '  }'],
    ['', '}'],
  ]);

  it('keeps the text, one string per line', () => {
    expect(code.code).toHaveLength(7);
    expect(code.code[4]).toBe('    go();');
  });

  it('finds the first line of a label, 1-based', () => {
    expect(code.lineOf('step')).toBe(5);
    expect(code.lineOf('loop')).toBe(2);
  });

  it('finds every line of a statement', () => {
    expect(code.linesOf('loop')).toEqual([2, 3, 4]);
    expect(code.linesOf('step')).toEqual([5]);
  });
});

describe('show and list', () => {
  it('writes missing values as a hyphen', () => {
    expect(show(null)).toBe('-');
    expect(show(4)).toBe('4');
    expect(list([1, null, 3])).toBe('[1, -, 3]');
    expect(list([])).toBe('[]');
  });
});

describe('callSignature', () => {
  it('names each argument, arrays as literals and single values plain', () => {
    expect(
      callSignature({
        name: 'binarySearch',
        args: [
          { name: 'array', value: [1, 4, 9] },
          { name: 'target', value: 4 },
        ],
      }),
    ).toBe('binarySearch(array=[1, 4, 9], target=4)');
  });

  it('writes a call without arguments', () => {
    expect(callSignature({ name: 'pop', args: [] })).toBe('pop()');
  });
});
