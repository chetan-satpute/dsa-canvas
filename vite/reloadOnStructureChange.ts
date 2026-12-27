import { normalizePath, type Plugin } from 'vite';

/** The part of a module graph node this plugin reads. */
export type ModuleLike = {
  file: string | null;
  importers: Set<ModuleLike>;
};

/**
 * Whether any of `modules`, or anything that imports them however far up,
 * lives in `folder` (an absolute path with forward slashes, ending in one,
 * as Vite gives module files on every OS).
 */
export function reachesStructures(
  modules: Iterable<ModuleLike>,
  folder: string,
): boolean {
  const seen = new Set<ModuleLike>();
  const queue = [...modules];
  for (let next = queue.pop(); next; next = queue.pop()) {
    if (seen.has(next)) continue;
    seen.add(next);
    if (next.file?.startsWith(folder)) return true;
    queue.push(...next.importers);
  }
  return false;
}

/**
 * Reloads the whole page when a change reaches a module in src/structures.
 *
 * Hot reload re-runs a changed module and everything importing it, which
 * defines the structure classes again. The canvas keeps the structures it
 * made from the old classes, so `instanceof` checks (kindOf) stop matching
 * and old instances would run old code next to new. A reload starts both
 * fresh. Changes that never reach a structure still hot reload.
 */
export function reloadOnStructureChange(): Plugin {
  let folder = '';
  return {
    name: 'reload-on-structure-change',
    apply: 'serve',
    configResolved(config) {
      // Vite's paths use forward slashes even on Windows.
      folder = normalizePath(`${config.root}/src/structures`) + '/';
    },
    hotUpdate({ modules }) {
      if (this.environment.name !== 'client') return;
      if (!reachesStructures(modules, folder)) return;
      this.environment.hot.send({ type: 'full-reload' });
      return [];
    },
  };
}
