import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const moduleRoot = dirname(fileURLToPath(import.meta.url));
const driverEntry = join(moduleRoot, 'node_modules/@springfield/ham-radio-driver/src/index.ts');

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@springfield/ham-radio-driver': driverEntry,
    },
  },
});
