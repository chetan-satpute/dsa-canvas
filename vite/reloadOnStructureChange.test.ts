import { describe, expect, it, vi } from 'vitest';

import {
  type ModuleLike,
  reachesStructures,
  reloadOnStructureChange,
} from './reloadOnStructureChange.ts';

const ROOT = '/project';

/** A module at `file`, imported by `importers`. */
const mod = (file: string | null, ...importers: ModuleLike[]): ModuleLike => ({
  file: file && `${ROOT}/${file}`,
  importers: new Set(importers),
});

describe('reachesStructures', () => {
  const structures = `${ROOT}/src/structures/`;

  it('is true for a structure module itself', () => {
    expect(reachesStructures([mod('src/structures/Heap.ts')], structures)).toBe(
      true,
    );
  });

  it('is true when a structure module imports it, however far up', () => {
    const app = mod('src/App.tsx');
    const array = mod('src/structures/ArrayStructure.ts', app);
    const scene = mod('src/structures/scene.ts', array);
    const nodes = mod('src/canvas/style/nodes.ts', scene, app);
    expect(reachesStructures([nodes], structures)).toBe(true);
  });

  it('is false when no structure module imports it', () => {
    const app = mod('src/App.tsx');
    const page = mod('src/components/AlgorithmPage.tsx', app);
    expect(reachesStructures([page], structures)).toBe(false);
  });

  it('ignores files outside the folder that share its prefix', () => {
    expect(
      reachesStructures([mod('src/structures-old/Heap.ts')], structures),
    ).toBe(false);
  });

  it('copes with import cycles and modules without a file', () => {
    const a = mod('src/a.ts');
    const b = mod('src/b.ts', a);
    a.importers.add(b);
    const virtual = mod(null, a);
    expect(reachesStructures([virtual], structures)).toBe(false);
  });
});

describe('reloadOnStructureChange', () => {
  /** Runs the plugin's hot update for `modules` in `environment`. */
  const update = (
    modules: ModuleLike[],
    environment = 'client',
    root = ROOT,
  ) => {
    const plugin = reloadOnStructureChange();
    (plugin.configResolved as (config: { root: string }) => void)({ root });
    const send = vi.fn();
    const hook = plugin.hotUpdate as (
      this: unknown,
      options: { modules: ModuleLike[] },
    ) => ModuleLike[] | void;
    const result = hook.call(
      { environment: { name: environment, hot: { send } } },
      { modules },
    );
    return { result, send };
  };

  it('reloads the page, and skips the hot update, for a structure change', () => {
    const { result, send } = update([
      mod('src/canvas/style/nodes.ts', mod('src/structures/scene.ts')),
    ]);
    expect(send).toHaveBeenCalledWith({ type: 'full-reload' });
    expect(result).toEqual([]);
  });

  it('leaves other changes to hot reload', () => {
    const { result, send } = update([mod('src/components/Sidebar.tsx')]);
    expect(send).not.toHaveBeenCalled();
    expect(result).toBeUndefined();
  });

  it('only acts in the browser', () => {
    const { result, send } = update([mod('src/structures/Heap.ts')], 'ssr');
    expect(send).not.toHaveBeenCalled();
    expect(result).toBeUndefined();
  });

  it("matches Vite's forward-slash paths on Windows too", () => {
    const heap: ModuleLike = {
      file: 'C:/proj/src/structures/Heap.ts',
      importers: new Set(),
    };
    const { send } = update([heap], 'client', 'C:/proj');
    expect(send).toHaveBeenCalledWith({ type: 'full-reload' });
  });
});
