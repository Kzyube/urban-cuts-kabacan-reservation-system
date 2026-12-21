import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const brave = '/opt/brave.com/brave/brave'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:3137',
    browserName: 'chromium',
    launchOptions: {
      executablePath: process.env.CHROME_PATH || (existsSync(brave) ? brave : undefined),
    },
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  webServer: {
    command: 'node --env-file=.env.local --import tsx tests/server.ts',
    url: 'http://127.0.0.1:3137',
    timeout: 60000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 7000 },
  },
})
