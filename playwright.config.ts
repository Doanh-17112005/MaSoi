import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5273',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx server/src/index.ts',
      url: 'http://127.0.0.1:3101/api/health',
      reuseExistingServer: false,
      env: {
        PORT: '3101',
        HOST: '127.0.0.1',
        WEREWOLF_DB_PATH: './e2e-test.db',
        WEREWOLF_SESSION_SECRET: 'e2e-test-secret-key-do-not-use-in-prod',
      },
    },
    {
      command: 'npx vite --config client/vite.config.ts --host 127.0.0.1 --port 5273',
      url: 'http://127.0.0.1:5273',
      reuseExistingServer: false,
      env: {
        VITE_PORT: '5273',
        VITE_API_PORT: '3101',
      },
    },
  ],
});
