import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:4174';

export default defineConfig({
  testDir: 'tests/demo-v2',
  testMatch: '**/*.e2e.ts',
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  outputDir: 'design-v2/test-results/artifacts',
  webServer: {
    command:
      'npm run build:demo-v2 -- --outDir test-results/dist && ' +
      'npm exec -- vite preview --config design-v2/vite.config.ts --host 127.0.0.1 --port 4174 ' +
      '--strictPort --outDir test-results/dist',
    url,
    reuseExistingServer: false,
    timeout: 90_000,
  },
  use: {
    baseURL: url,
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
