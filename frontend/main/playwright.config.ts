import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3100',
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_PATH || '/usr/bin/chromium',
      args: ['--no-sandbox'],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node ../../backend/scripts/preview-mer-navigation.mjs',
      port: 3101,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node tests/fixtures/upstream.mjs',
      port: 3199,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node .output/server/index.mjs',
      port: 3100,
      env: {
        PORT: '3100',
        HOST: '127.0.0.1',
        NUXT_UPSTREAM_API_BASE: 'http://127.0.0.1:3199/api/v2',
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
})
