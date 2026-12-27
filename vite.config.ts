/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { reloadOnStructureChange } from './vite/reloadOnStructureChange.ts';

// https://vite.dev/config/
export default defineConfig({
  // First, so a structure change reloads before react tries to hot swap.
  plugins: [reloadOnStructureChange(), react(), tailwindcss()],
  test: {
    // Until the first test is written, so `pnpm check` still passes.
    passWithNoTests: true,
    // Vitest empties CSS imports; let index.css through so a test can read
    // its `wide:` variant (imported with `?raw`).
    css: { include: [/index\.css/] },
  },
});
