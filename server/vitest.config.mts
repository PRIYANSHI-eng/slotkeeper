import { defineConfig } from 'vitest/config';

/**
 * The API tests need a running MongoDB (the same one used for development).
 * They use their own database, "slotkeeper_test", which is emptied before
 * every test. The development database is never touched.
 * Set MONGODB_TEST_URI to point the tests at a different server.
 */
const testDatabaseUri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/slotkeeper_test';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // The API test files share one test database, so run them one after another.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    // Values used only while testing. They are not real secrets.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-chars',
      MONGODB_URI: testDatabaseUri,
    },
  },
});
