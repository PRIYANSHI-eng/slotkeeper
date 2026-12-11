import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // API tests share one in-memory database per file, so run files one by one.
    fileParallelism: false,
    testTimeout: 20_000,
    // The first run downloads a MongoDB binary for the in-memory database.
    hookTimeout: 180_000,
    // Values used only while testing. They are not real secrets.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-chars',
      MONGODB_URI: 'mongodb://replaced-by-in-memory-server/test',
    },
  },
});
