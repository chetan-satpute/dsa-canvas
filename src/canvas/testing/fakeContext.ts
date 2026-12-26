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
 * `set <name>`; `save`/`restore` roll properties back like a real context.
 * `measureText` gives 8 units per character. Throws once `maxArcs` arcs are drawn, so a runaway loop fails
 * fast instead of hanging the test run.
 */
export function createFakeContext({ maxArcs = 200_000 } = {}) {
  const calls: Recorded[] = [];
  const props: Record<string | symbol, unknown> = { globalAlpha: 1 };
  // save()/restore() snapshot and roll back properties, as a real context
  // does, so tests can check that drawing code doesn't leak state.
  const saved: Record<string | symbol, unknown>[] = [];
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
        if (name === 'save') saved.push({ ...target });
        if (name === 'restore' && saved.length > 0) {
          const snapshot = saved.pop()!;
          for (const key of Reflect.ownKeys(target)) delete target[key];
          Object.assign(target, snapshot);
        }
        if (name === 'arc' && ++arcCount > maxArcs) {
          throw new Error(`more than ${maxArcs} arcs drawn`);
        }
        // Text is measured as 8 units per character.
        if (name === 'measureText')
          return { width: String(args[0]).length * 8 };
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

  /** The properties currently set (after any restores). */
  const state = () => ({ ...props }) as Record<string, unknown>;

  return { ctx, calls, named, dots, state };
}
