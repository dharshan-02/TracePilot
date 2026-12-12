// Separate process restart and optional live provider verification on a disposable database.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
const name = 'tracepilot_runtime_' + randomUUID().replaceAll('-', '')
const uri = new URL(process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017')
uri.pathname = '/' + name
const root = 'http://127.0.0.1:4198'
let child
async function start() {
  child = spawn(process.execPath, ['server/dist/server.js'], {
    env: { ...process.env, NODE_ENV: 'test', PORT: '4198', MONGODB_URI: uri.href },
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  })
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(() => {
      throw Error('Test server failed to start')
    }),
  ])
  assert.equal((await fetch(root + '/health')).status, 200)
}
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const ended = once(child, 'exit')
    child.kill()
    await ended
  }
}
async function request(path, body) {
  const res = await fetch(root + '/api/v1' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', 'x-tracepilot-client': 'workspace' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await res.json()
  if (!res.ok) throw Error(result.error.code + ' · ' + result.error.message)
  return result.data
}
try {
  await start()
  const repo = await request('/repositories/demo', {})
  const snaps = await request('/repositories/' + repo._id + '/snapshots')
  const report = await request('/repositories/' + repo._id + '/analyses', {
    baselineSnapshotId: snaps[0]._id,
    targetSnapshotId: snaps[1]._id,
  })
  await stop()
  await start()
  const reloaded = await request('/analyses/' + report._id)
  assert.deepEqual(reloaded.result, report.result)
  console.log('Verified report data after Express process restart', reloaded.result.metrics)
  if (process.argv.includes('--pr-ui')) {
    const { chromium } = await import('@playwright/test')
    const browser = await chromium.launch({
      channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
      env: Object.fromEntries(
        Object.entries(process.env).filter(
          ([key]) => !['GH_TOKEN', 'GITHUB_TOKEN', 'MONGODB_URI', 'TEST_MONGODB_URI'].includes(key),
        ),
      ),
    })
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await page.goto(root)
      await page.getByRole('button', { name: 'Import repository' }).click()
      const dialog = page.getByRole('dialog')
      async function browse(mode, text, slug) {
        await dialog.getByRole('button', { name: 'Browse public repositories' }).click()
        await dialog.getByLabel('Search by').selectOption(mode)
        await dialog.getByLabel('Repository search').fill(text)
        await dialog.getByRole('button', { name: 'Search public repositories' }).click()
        await dialog.getByRole('button', { name: slug }).first().click()
      }
      await browse('owner', 'dharshan-02', 'dharshan-02/TracePilot')
      await dialog.getByLabel('Baseline branch').selectOption('main')
      assert.equal(await dialog.getByLabel('Baseline ref').inputValue(), 'main')
      await dialog.getByLabel('Target branch').selectOption({ index: 1 })
      if (process.env.TRACEPILOT_SCREENSHOTS)
        await page.screenshot({ path: 'output/playwright/branches.png', animations: 'disabled' })
      await dialog.getByRole('button', { name: 'Pull request', exact: true }).click()
      await browse('search', 'is-stream', 'sindresorhus/is-stream')
      await dialog.getByLabel('Pull request status').selectOption('closed')
      await dialog.getByRole('button', { name: /^#17 / }).click()
      assert.equal(
        await dialog.getByLabel('GitHub pull request URL').inputValue(),
        'https://github.com/sindresorhus/is-stream/pull/17',
      )
      if (process.env.TRACEPILOT_SCREENSHOTS)
        await page.screenshot({ path: 'output/playwright/pulls.png', animations: 'disabled' })
      const result = page.waitForResponse((r) => r.url().endsWith('/repositories/import'), {
        timeout: 105000,
      })
      await dialog.getByRole('button', { name: 'Analyze pull request' }).click()
      const response = await result
      if (!response.ok()) throw Error((await response.json()).error.code)
      await page.getByText('View pull request', { exact: false }).waitFor()
      await page.reload()
      await page.getByLabel('Export format').waitFor()
      const saved = await request('/analyses/' + page.url().split('/').at(-1))
      assert.equal(saved.repository, 'sindresorhus/is-stream#17')
      assert.ok(saved.result.changes.length)
      assert.ok(
        saved.result.tests.some(
          (test) => test.path === 'test.js' && test.reason === 'Direct import',
        ),
      )
      console.log(
        'Browser PR review verified',
        saved.baseRevision,
        saved.targetRevision,
        saved.result.metrics,
      )
      if (process.env.TRACEPILOT_SCREENSHOTS)
        await page.screenshot({
          path: 'output/playwright/pr.png',
          fullPage: true,
          animations: 'disabled',
        })
    } finally {
      await browser.close()
    }
  } else if (process.argv.includes('--pr')) {
    const pr = await request('/repositories/import', {
      pullRequestUrl: 'https://github.com/sindresorhus/is-stream/pull/17',
    })
    const root = '/repositories/' + pr._id
    const [a, b] = await request(root + '/snapshots')
    const review = await request(root + '/analyses', {
      baselineSnapshotId: a._id,
      targetSnapshotId: b._id,
    })
    assert.equal(pr.slug, 'sindresorhus/is-stream#17')
    assert.notEqual(a.revision, b.revision)
    assert.ok(review.result.changes.length)
    console.log('Live PR verified', a.revision, b.revision, review.result.metrics)
  }
  if (process.argv.includes('--github')) {
    const live = await request('/repositories/import', {
      repository: 'sindresorhus/is-stream',
      baseRef: 'v3.0.0',
      targetRef: 'v4.0.0',
    })
    const [a, b] = await request('/repositories/' + live._id + '/snapshots')
    const comparison = await request('/repositories/' + live._id + '/analyses', {
      baselineSnapshotId: a._id,
      targetSnapshotId: b._id,
    })
    console.log('Live public import verified', a.revision, b.revision, comparison.result.metrics)
  }
} finally {
  await stop()
  await mongoose.connect(uri.href)
  try {
    if (mongoose.connection.name === name && /^tracepilot_runtime_[a-f0-9]{32}$/.test(name))
      await mongoose.connection.dropDatabase()
  } finally {
    await mongoose.disconnect()
  }
}
