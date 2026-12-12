import { randomBytes, randomUUID } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { once } from 'node:events'
import { test, expect, type Page } from '@playwright/test'
import mongoose from 'mongoose'
import { makeApp } from '../../server/src/app'
import { prepareModels } from '../../server/src/db/models'
import { prepareAccounts } from '../../server/src/auth/http'

const dbName = 'tracepilot_host_ui_' + randomUUID().replaceAll('-', '')
const origin = 'http://127.0.0.1:4199'
let server: Server

test.beforeAll(async () => {
  process.env.NODE_ENV = 'test'
  process.env.TRACEPILOT_MODE = 'hosted'
  await mongoose.connect(process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017', { dbName })
  await Promise.all([prepareModels(), prepareAccounts()])
  const app = makeApp({ origin, secret: randomBytes(32).toString('hex') })
  // Reproduce the TLS terminator's forwarding header only on this loopback test listener.
  // Chromium allows Secure cookies on loopback, so production cookie flags stay intact.
  server = createServer((req, res) => {
    req.headers['x-forwarded-proto'] = 'https'
    app(req, res)
  })
  server.listen(4199, '127.0.0.1')
  await once(server, 'listening')
})
test.afterAll(async () => {
  server?.close()
  if (mongoose.connection.name === dbName && /^tracepilot_host_ui_[a-f0-9]{32}$/.test(dbName))
    await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})
async function capture(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (process.env.TRACEPILOT_SCREENSHOTS) {
    await page.screenshot({
      path: 'output/playwright/' + name + '-' + page.viewportSize()?.width + '.png',
      fullPage: true,
      animations: 'disabled',
    })
  }
}
async function openSidebar(page: Page) {
  const toggle = page.getByRole('button', { name: 'Toggle navigation' })
  if (await toggle.isVisible()) await toggle.click()
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
}
async function logout(page: Page) {
  await page.getByLabel('Workspace account').click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible()
}
test('hosted demo entry, saved result, guest permissions and logout', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(origin)
  const start = page.getByRole('button', { name: 'Try the demo' })
  await expect(start).toBeVisible()
  await capture(page, 'entry')
  await start.click()
  const run = page.getByRole('button', { name: 'Run analysis' })
  await expect(run).toBeVisible({ timeout: 10000 })
  await capture(page, 'compare')
  await run.click()
  await expect(page.getByLabel('Line diff')).toBeVisible()
  const narrow = (page.viewportSize()?.width ?? 0) <= 560
  if (narrow) await page.getByRole('button', { name: 'Graph view' }).click()
  await expect(page.locator('.react-flow__node')).toHaveCount(10)
  await page.reload()
  await expect(page.getByText('Moderate', { exact: true })).toBeVisible()
  await expect(page.locator(narrow ? '.graph-list .file-button' : '.react-flow__node')).toHaveCount(
    10,
  )
  await expect(page.getByLabel('Line diff')).toBeVisible()
  await capture(page, 'report')
  await page.goto(origin)
  await expect(page.getByRole('heading', { name: 'Workspace overview' })).toBeVisible()
  await capture(page, 'overview')
  await page.goto(origin + '/repositories')
  await expect(page.getByText('Sign in with an account to import from GitHub.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import repository' })).toHaveCount(0)
  await openSidebar(page)
  await expect(page.locator('.session-time')).toContainText('left')
  await capture(page, 'navigation')
  await page.getByRole('link', { name: 'Demo session' }).click()
  await expect(page.getByRole('heading', { name: 'Demo session' })).toBeVisible()
  await expect(page.getByText(/Session ends/)).toBeVisible()
  await capture(page, 'profile')
  await openSidebar(page)
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await page.getByRole('button', { name: 'Stay in demo' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openSidebar(page)
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await page.getByRole('button', { name: 'End demo' }).click()
  await expect(start).toBeVisible()
  expect((await page.request.get(origin + '/api/v1/dashboard')).status()).toBe(401)
  await start.click()
  await expect(run).toBeVisible({ timeout: 10000 })
  const dashboard = await page.request.get(origin + '/api/v1/dashboard')
  expect((await dashboard.json()).data.reports).toBe(0)
  expect(errors).toEqual([])
})
test('hosted registration, sign-out and returning account access', async ({ page }) => {
  const password = randomBytes(18).toString('hex')
  const email = 'reviewer@example.test'
  await page.goto(origin)
  await page.getByRole('button', { name: 'Create an account' }).click()
  await page.getByLabel('Email').fill(email)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Import repository' })).toBeVisible()
  await logout(page)
  await page.getByLabel('Email').fill(email)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Workspace overview' })).toBeVisible()
  if ((page.viewportSize()?.width ?? 0) > 800) {
    await page.getByRole('button', { name: 'Hide sidebar' }).click()
    await expect(page.locator('.sidebar')).toBeHidden()
    await page.getByRole('button', { name: 'Show sidebar' }).click()
  } else {
    await openSidebar(page)
    await page.keyboard.press('Escape')
    await expect(page.locator('.sidebar')).toBeHidden()
    await expect(page.getByLabel('Toggle navigation')).toBeFocused()
  }
  await openSidebar(page)
  await page.getByRole('link', { name: 'My profile' }).click()
  await expect(page.locator('.identity')).toContainText(email)
  const motion = page.getByRole('switch', { name: 'Reduce motion' })
  await motion.check()
  await page.reload()
  await expect(motion).toBeChecked()
  await expect(page.locator('#main')).toHaveCSS('animation-name', 'none')
  await openSidebar(page)
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Try the demo' })).toBeVisible()
})
