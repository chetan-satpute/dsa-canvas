/** One recorded method call or property assignment on the fake context. */
export type Recorded = {
  name: string;
  args: unknown[];
  /** `globalAlpha` at the time of the call. */
  alpha: number;
};

export type Dot = { x: number; y: number; alpha: number };

/**
 * A stand-in for CanvasRenderingContext2D that records every call, so drawing
 * code can be tested in Node. Property assignments are recorded as
 * `set <name>`. Throws once `maxArcs` arcs are drawn, so a runaway loop fails
 * fast instead of hanging the test run.
 */
export function createFakeContext({ maxArcs = 200_000 } = {}) {
  const calls: Recorded[] = [];
  const props: Record<string | symbol, unknown> = { globalAlpha: 1 };
  let arcCount = 0;

  const ctx = new Proxy(props, {
    get(target, name) {
      if (name in target) return target[name];
      return (...args: unknown[]) => {
        calls.push({
          name: String(name),
          args,
          alpha: target.globalAlpha as number,
        });
        if (name === 'arc' && ++arcCount > maxArcs) {
          throw new Error(`more than ${maxArcs} arcs drawn`);
        }
      };
    },
    set(target, name, value) {
      target[name] = value;
      calls.push({
        name: `set ${String(name)}`,
        args: [value],
        alpha: target.globalAlpha as number,
      });
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

  const named = (name: string) => calls.filter((c) => c.name === name);
  const dots = (): Dot[] =>
    named('arc').map((c) => ({
      x: c.args[0] as number,
      y: c.args[1] as number,
      alpha: c.alpha,
    }));

  return { ctx, calls, named, dots };
}
