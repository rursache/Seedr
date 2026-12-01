import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    env: {
      LOG_LEVEL: 'silent',
    },
  },
  resolve: {
    alias: [
      { find: /^@src\//, replacement: fromRoot('./src/') },
      { find: /^@ui\//, replacement: fromRoot('./ui/src/') },
      { find: /^@\//, replacement: fromRoot('./ui/src/') },
      { find: /^@tests\//, replacement: fromRoot('./tests/') },
      { find: /^vue$/, replacement: fromRoot('./ui/node_modules/vue') },
      { find: /^pinia$/, replacement: fromRoot('./ui/node_modules/pinia') },
    ],
  },
});
