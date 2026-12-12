import { defineConfig } from '@playwright/test'
import { randomUUID } from 'node:crypto'
const name = 'tracepilot_e2e_' + randomUUID().replaceAll('-', '')
const uri = new URL(process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017')
uri.pathname = '/' + name
process.env.TRACEPILOT_E2E_DB = name
export default defineConfig({
  testDir: './tests/e2e',
  globalTeardown: './tests/cleanup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4197',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', use: { viewport: { width: 360, height: 800 } } },
  ],
  webServer: {
    command: 'node server/dist/server.js',
    url: 'http://127.0.0.1:4197/health',
    reuseExistingServer: false,
    env: { PORT: '4197', NODE_ENV: 'test', MONGODB_URI: uri.href },
    timeout: 30000,
  },
})
