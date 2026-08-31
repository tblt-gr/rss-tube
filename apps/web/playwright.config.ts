import { defineConfig, devices } from '@playwright/test'
import { API_URL, WEB_PORT, WEB_URL } from './e2e/stack'

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  workers: 1,
  // The journey mutates a database that lives for the whole run: a retry would replay account
  // creation against an account that already exists.
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: WEB_URL,
    locale: 'fr-FR',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
    url: WEB_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { API_PROXY_TARGET: API_URL },
  },
})
