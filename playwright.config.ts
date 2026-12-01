import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx server/src/index.ts',
      url: 'http://127.0.0.1:3001/api/health',
      reuseExistingServer: false,
      env: {
        PORT: '3001',
        HOST: '127.0.0.1',
        TYPERUSH_DB_PATH: './e2e-test.db',
        TYPERUSH_SESSION_SECRET: 'e2e-test-secret-key-do-not-use-in-prod',
      },
    },
    {
      command: 'npx vite --config client/vite.config.ts --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: false,
    },
  ],
});
