import { describe, expect, it } from 'vitest';

import { parseValue } from '../structures/operations';
import { type RunStep, startRun, stepsRun } from './run';

const runStep = (n: number, last = false): RunStep => ({
  lines: [n],
  message: `step ${n}`,
  last,
  calls: [],
  picture: () => ({ scene: { nodes: [], edges: [] }, focus: null }),
});

function* three() {
  yield 1;
  yield 2;
  yield 3;
}

describe('stepsRun', () => {
  const make = (onFinish = () => ({ deleted: true })) =>
    stepsRun(three(), (n) => runStep(n, n === 3), onFinish);

  it('steps forward, then keeps giving the last step', () => {
    const run = make();
    expect([1, 2, 3, 4].map(() => run.next().message)).toEqual([
      'step 1',
      'step 2',
      'step 3',
      'step 3',
    ]);
  });

  it('finishes only once at the end, with the last raw step', () => {
    let given: number | null = null;
    const run = stepsRun(
      three(),
      (n) => runStep(n, n === 3),
      (last) => {
        given = last;
        return { deleted: true };
      },
    );
    run.next();
    expect(run.finish()).toEqual({ deleted: false });
    expect(given).toBeNull();
    run.next();
    run.next();
    expect(run.finish()).toEqual({ deleted: true });
    expect(given).toBe(3);
  });

  it('treats finishing without a result as not deleted', () => {
    const run = stepsRun(
      three(),
      (n) => runStep(n, n === 3),
      () => undefined,
    );
    run.next();
    run.next();
    run.next();
    expect(run.finish()).toEqual({ deleted: false });
  });

  it('holds on the last step it saw if the steps end unmarked', () => {
    const run = stepsRun(
      three(),
      (n) => runStep(n),
      () => undefined,
    );
    for (let i = 0; i < 5; i++) run.next();
    expect(run.next().message).toBe('step 3');
  });
});

describe('startRun', () => {
  it('starts when the inputs are fine', () => {
    const result = startRun(() => make());
    expect(result.ok).toBe(true);
  });

  it('turns a bad input into a message about its field', () => {
    expect(startRun(() => (parseValue('x', 'target'), make()))).toEqual({
      ok: false,
      error: expect.stringMatching(/whole number/),
      field: 'target',
    });
  });

  it('turns a structure refusal into a message', () => {
    expect(
      startRun(() => {
        throw new RangeError('Sort the array first');
      }),
    ).toEqual({ ok: false, error: 'Sort the array first' });
  });

  it('lets real bugs through', () => {
    expect(() =>
      startRun(() => {
        throw new TypeError('bug');
      }),
    ).toThrow(TypeError);
  });

  const make = () =>
    stepsRun(
      three(),
      (n) => runStep(n, n === 3),
      () => undefined,
    );
});
