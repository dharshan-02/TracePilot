import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
test.afterEach(async ({ request, baseURL }) => {
  if (baseURL !== 'http://127.0.0.1:4197') throw new Error('Expected isolated test server')
  const response = await request.get('/api/v1/repositories')
  for (const repo of (await response.json()).data.items) {
    await request.delete('/api/v1/repositories/' + repo._id, {
      headers: { 'x-tracepilot-client': 'workspace' },
    })
  }
})
async function navigate(page: Page, label: string) {
  const menu = page.getByRole('button', { name: 'Toggle navigation' })
  if (await menu.isVisible()) await menu.click()
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: label, exact: true })
    .click()
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
test('empty workspace → index → explore → compare → saved evidence → reload → confirmed deletion', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  await expect(page.getByText('No analyses yet')).toBeVisible()
  await expect(page.getByText('Database online')).toBeVisible()
  await noOverflow(page)
  await page.getByRole('button', { name: 'Load demo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Change analysis', exact: true })).toBeVisible()
  await navigate(page, 'Dependency explorer')
  await page.locator('.react-flow__node').filter({ hasText: 'session.ts' }).first().click()
  await expect(page.locator('.inspector .filepath')).toHaveText('src/auth/session.ts')
  await page.getByRole('textbox', { name: 'Find a file' }).fill('middleware/auth')
  await page.getByRole('button', { name: 'src/middleware/auth.ts', exact: true }).first().click()
  await expect(page.getByText('L1 · import ../auth/session', { exact: true })).toBeVisible()
  await page.getByText('View source', { exact: true }).click()
  await expect(page.locator('pre')).toContainText('sessionActive')
  await page.getByRole('button', { name: 'List view' }).click()
  const search = page.getByRole('textbox', { name: 'Find graph file' })
  await expect(search).toBeVisible()
  await search.fill('Z-NOT-PRESENT')
  await expect(page.getByText('No files match this search and filter.')).toBeVisible()
  await search.fill('ACCOUNT')
  await expect(page.locator('.graph-list .file-button')).toHaveCount(2)
  await noOverflow(page)
  await navigate(page, 'Change analysis')
  await page.getByRole('button', { name: 'Run analysis' }).click()
  await expect(page.getByRole('heading', { name: 'Session expiry review' })).toBeVisible()
  await expect(page.getByText('Moderate', { exact: true })).toBeVisible()
  async function exportFile(format: string) {
    await page.getByLabel('Export format').selectOption(format)
    const next = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download', exact: true }).click()
    const file = await next
    expect(file.suggestedFilename()).toMatch(new RegExp('[.]' + format + '$'))
    return file
  }
  const markdown = await exportFile('md')
  expect(await readFile(await markdown.path(), 'utf8')).toContain('src/auth/session.ts')
  const pdf = await exportFile('pdf')
  expect((await readFile(await pdf.path())).subarray(0, 5).toString()).toBe('%PDF-')
  const download = await exportFile('json')
  const saved = await (
    await page.request.get('/api/v1/analyses/' + page.url().split('/').at(-1))
  ).json()
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))).toEqual(saved.data)
  await expect(page.getByText('Suggested test:', { exact: false })).toBeVisible()
  await expect(page.getByLabel('Line diff')).toContainText('Number.isFinite')
  await page.getByRole('button', { name: 'Impact paths', exact: true }).click()
  await page.getByRole('button', { name: 'src/routes/account.ts', exact: true }).click()
  await expect(page.getByText('Distance 2 to changed file')).toBeVisible()
  await page.getByRole('button', { name: 'Inspect import evidence' }).click()
  await expect(page.getByRole('heading', { name: 'File inspector' })).toBeVisible()
  await page.getByRole('button', { name: 'Recommended tests', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'tests/session.test.ts', exact: true }),
  ).toBeVisible()
  await expect(
    page
      .locator('.evidence-row')
      .getByRole('button', { name: 'tests/account.test.ts', exact: true }),
  ).toBeVisible()
  await noOverflow(page)
  const reportUrl = page.url()
  await navigate(page, 'History')
  await page.reload()
  await page.getByRole('link', { name: 'Session expiry review' }).click()
  await expect(page).toHaveURL(reportUrl)
  await navigate(page, 'History')
  await page.getByRole('button', { name: 'Delete report' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Delete report' }).click()
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(page.getByRole('heading', { name: 'No saved reports' })).toBeVisible()
  await navigate(page, 'Repositories')
  await page.getByRole('link', { name: /tracepilot\/checkout-api/ }).click()
  await page.getByRole('button', { name: 'Delete repository' }).click()
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(page.getByText('Your library is empty')).toBeVisible()
  expect(errors).toEqual([])
})
test('import validation preserves input, keyboard dismisses dialog, failed read can recover', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import repository' }).click()
  await page.getByLabel('GitHub repository').fill('https://example.com/wrong')
  await page.getByLabel('Baseline ref').fill('v1')
  await page.getByLabel('Target ref').fill('main')
  await page.getByRole('button', { name: 'Import revisions' }).click()
  await expect(page.getByRole('alert')).toContainText('Enter a GitHub')
  await expect(page.getByLabel('Baseline ref')).toHaveValue('v1')
  await page.getByLabel('GitHub repository').fill('  https://github.com/owner/repo.git  ')
  await page.getByLabel('Baseline ref').fill(' main ')
  await page.getByRole('button', { name: 'Import revisions' }).click()
  await expect(page.getByRole('alert')).toContainText('Choose two different revisions.')
  await expect(page.getByLabel('Baseline ref')).toHaveValue(' main ')
  await page.getByLabel('Target ref').fill('   ')
  await page.getByRole('button', { name: 'Import revisions' }).click()
  await expect(page.getByRole('alert')).toContainText('Enter both revisions.')
  await page.getByRole('button', { name: 'Pull request', exact: true }).click()
  await page.getByLabel('GitHub pull request URL').fill('https://example.com/repo/name/pull/3')
  await page.getByRole('dialog').getByRole('button', { name: 'Analyze pull request' }).click()
  await expect(page.getByRole('alert')).toContainText('GitHub pull request URL')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.route('**/api/v1/repositories?*', (route) => route.abort())
  await navigate(page, 'Repositories')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute('**/api/v1/repositories?*')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByText('Your library is empty')).toBeVisible()
})

test('library refreshes after an indexing response is lost following a real database write', async ({
  page,
}) => {
  await page.goto('/repositories')
  await expect(page.getByText('Your library is empty')).toBeVisible()
  // Let Express commit the sample to MongoDB, then drop only the response to the browser.
  await page.route('**/api/v1/repositories/demo', async (route) => {
    const response = await route.fetch()
    expect(response.status()).toBe(201)
    await route.abort('connectionreset')
  })
  await page.getByRole('button', { name: 'Load demo', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('API could not be reached')
  await expect(page.getByRole('link', { name: /tracepilot\/checkout-api/ })).toBeVisible()
})

test('price revision produces a distinct catalog report', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load demo', exact: true }).click()
  const swap = page.getByRole('button', { name: 'Swap revisions' })
  const baseline = page.getByLabel('Baseline revision')
  const target = page.getByLabel('Target revision')
  const start = await baseline.inputValue(),
    end = await target.inputValue()
  await swap.click()
  await expect(baseline).toHaveValue(end)
  await expect(target).toHaveValue(start)
  await swap.click()
  await page
    .getByLabel('Target revision', { exact: false })
    .selectOption({ label: 'Price formatting' })
  await page.getByRole('button', { name: 'Run analysis' }).click()
  await expect(page.getByRole('heading', { name: 'Price formatting review' })).toBeVisible()
  await expect(page.getByLabel('Line diff')).toContainText('Math.round')
  await page.getByRole('button', { name: 'Recommended tests', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'tests/catalog.test.ts', exact: true }),
  ).toBeVisible()
})

test('guided review saves the selected sample and reopens it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start guided review' }).click()
  const guide = page.getByRole('dialog', { name: 'Guided review' })
  await guide.getByRole('button', { name: 'Load sample project' }).click()
  await guide.getByRole('button', { name: 'Price formatting' }).click()
  await guide.getByRole('button', { name: 'Compare and save' }).click()
  await guide.getByRole('button', { name: 'Open saved report' }).click()
  await expect(page.getByRole('heading', { name: 'Price formatting review' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Line diff')).toContainText('Math.round')
  await noOverflow(page)
})
