import { z } from 'zod'
import { importLimits as limits } from '../config.js'
import { Problem } from '../lib/errors.js'
import { configPath, eligible, type Source } from '../analysis/indexer.js'
import type { Revision } from '../fixtures/demo.js'
const segment = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/
export function repositorySlug(input: string) {
  const raw = input
    .trim()
    .replace(/^https:\/\/github\.com\//, '')
    .replace(/\/$/, '')
    .replace(/\.git$/, '')
  const parts = raw.split('/')
  if (parts.length !== 2 || parts.some((p) => !segment.test(p) || p.includes('..')))
    throw new Problem(
      400,
      'INVALID_REPOSITORY',
      'Enter owner/repository or its canonical HTTPS GitHub URL.',
    )
  return raw.toLowerCase()
}
export const reference = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9][\w./-]*$/)
  .refine(
    (v) => !v.includes('..') && !v.includes('//') && !v.endsWith('/'),
    'Invalid revision name.',
  )
const sha = z.string().regex(/^[a-f0-9]{40}$/i)
const treeEntry = z.object({
  path: z.string(),
  type: z.string(),
  mode: z.string(),
  sha,
  size: z.number().int().nonnegative().optional(),
})
const fail = (message: string) => new Problem(422, 'IMPORT_LIMIT', message)
export async function boundedJson(response: Response, max: number) {
  if (Number(response.headers.get('content-length')) > max)
    throw fail('GitHub response exceeded the byte limit.')
  if (!response.body)
    throw new Problem(502, 'GITHUB_RESPONSE', 'GitHub returned an empty response.')
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > max) throw fail('GitHub response exceeded the byte limit.')
      chunks.push(value)
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
}
export function pullRequest(input: string) {
  const match =
    /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/([1-9]\d{0,8})(?:\/files)?\/?$/.exec(
      input.trim(),
    )
  if (!match)
    throw new Problem(
      400,
      'INVALID_PR',
      'Enter a public GitHub pull request URL ending in /pull/123.',
    )
  return { slug: repositorySlug(match[1]), number: Number(match[2]) }
}
export function importPullRequest(input: string, request: typeof fetch = fetch) {
  const pr = pullRequest(input)
  return fetchRevisions(pr.slug, { number: pr.number }, request)
}
export async function importGitHub(
  input: string,
  baseRef: string,
  targetRef: string,
  request: typeof fetch = fetch,
): Promise<Revision[]> {
  const slug = repositorySlug(input)
  reference.parse(baseRef)
  reference.parse(targetRef)
  return fetchRevisions(slug, { baseRef, targetRef }, request)
}
export function githubReader(root: string, signal: AbortSignal, request: typeof fetch = fetch) {
  return async function get<T>(path: string, schema: z.ZodType<T>, max = 2 * 1024 * 1024) {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'TracePilot',
    }
    if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN
    for (let attempt = 0; ; attempt++) {
      const res = await request(root + path, {
        headers,
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      })
      if (res.ok) return schema.parse(await boundedJson(res, max))
      await res.body?.cancel()
      if (res.status === 404)
        throw new Problem(
          404,
          'GITHUB_NOT_FOUND',
          'Public repository, pull request or revision was not found. Check the URL and source availability.',
        )
      if (res.status === 429 || res.status === 403)
        throw new Problem(
          429,
          'GITHUB_LIMIT',
          'GitHub denied the request or its API limit was reached. Check server token access or retry after the rate limit resets.',
        )
      if (res.status >= 500 && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 200))
        continue
      }
      throw new Problem(502, 'GITHUB_RESPONSE', 'GitHub could not serve the requested source.')
    }
  }
}
async function fetchRevisions(
  slug: string,
  source: { number: number } | { baseRef: string; targetRef: string },
  request: typeof fetch,
): Promise<Revision[]> {
  const cancel = new AbortController(),
    signal = AbortSignal.any([AbortSignal.timeout(90000), cancel.signal])
  const root = 'https://api.github.com/repos/' + slug
  const get = githubReader(root, signal, request)
  try {
    const metadata = await get(
      '',
      z.object({ private: z.boolean(), visibility: z.string().optional() }),
    )
    if (metadata.private || (metadata.visibility && metadata.visibility !== 'public'))
      throw new Problem(403, 'PUBLIC_ONLY', 'Only public GitHub repositories can be indexed.')
    let refs: string[], labels: string[]
    if ('number' in source) {
      const pr = await get(
        '/pulls/' + source.number,
        z.object({
          number: z.literal(source.number),
          base: z.object({ sha, ref: z.string().min(1).max(255) }),
          head: z.object({
            sha,
            ref: z.string().min(1).max(255),
            repo: z.object({ private: z.boolean(), visibility: z.string().optional() }).nullable(),
          }),
        }),
      )
      if (
        !pr.head.repo ||
        pr.head.repo.private ||
        (pr.head.repo.visibility && pr.head.repo.visibility !== 'public')
      )
        throw new Problem(
          422,
          'PR_SOURCE',
          'The pull request needs an available public head repository.',
        )
      // Compare the common ancestor to the submitted head, excluding unrelated base-branch changes.
      const comparison = await get(
        '/compare/' + pr.base.sha + '...' + pr.head.sha + '?per_page=1',
        z.object({ merge_base_commit: z.object({ sha }) }),
      )
      refs = [comparison.merge_base_commit.sha, pr.head.sha]
      labels = ['Merge base · ' + pr.base.ref, 'PR #' + pr.number + ' · ' + pr.head.ref]
    } else {
      refs = [source.baseRef, source.targetRef]
      labels = refs
    }
    const commits = []
    for (const ref of refs)
      commits.push(
        await get(
          '/commits/' + encodeURIComponent(ref),
          z.object({ sha, commit: z.object({ tree: z.object({ sha }) }) }),
        ),
      )
    if ('number' in source && commits.some((item, i) => item.sha !== refs[i]))
      throw new Problem(502, 'PR_COMMIT', 'GitHub returned a different commit than requested.')
    if (commits[0].sha === commits[1].sha)
      throw new Problem(
        400,
        'IDENTICAL_REFS',
        'Both refs resolve to the same commit. Choose two different revisions.',
      )
    // A pair often shares most blobs. Keep content local to this single authorized import.
    const decoded = new Map<string, string>()
    const revisions: Revision[] = []
    for (const [i, commit] of commits.entries()) {
      const tree = await get(
        '/git/trees/' + commit.commit.tree.sha + '?recursive=1',
        z.object({ truncated: z.boolean(), tree: z.array(treeEntry) }),
      )
      if (tree.truncated)
        throw fail('GitHub truncated the source tree. Choose a smaller repository.')
      const blobs = tree.tree.filter((e) => e.type !== 'tree')
      const regular = blobs.filter(
        (e) => e.type === 'blob' && ['100644', '100755'].includes(e.mode),
      )
      const configs = regular.filter((e) => configPath(e.path))
      if (configs.length > 16 || configs.some((c) => (c.size ?? Infinity) > 65536))
        throw fail(
          'A revision can include at most 16 TypeScript configuration files of 64 KiB each.',
        )
      const sources = regular.filter((e) => eligible(e.path))
      if (!sources.length) throw fail('This revision contains no supported source files.')
      const entries = [...sources, ...configs]

      if (
        sources.length > limits.files ||
        entries.some((e) => e.size === undefined || e.size > limits.fileBytes) ||
        entries.reduce((s, e) => s + e.size!, 0) > limits.totalBytes
      )
        throw fail(
          'Source exceeds the configured limit of ' +
            limits.files +
            ' files, ' +
            limits.fileBytes +
            ' bytes per file or ' +
            limits.totalBytes +
            ' bytes per revision.',
        )
      const files: Source[] = []
      for (let offset = 0; offset < entries.length; offset += 4) {
        files.push(
          ...(await Promise.all(
            entries.slice(offset, offset + 4).map(async (e) => {
              const cached = decoded.get(e.sha)
              if (cached !== undefined) {
                if (Buffer.byteLength(cached) !== e.size)
                  throw fail('Size-inconsistent source was encountered.')
                return { path: e.path, content: cached }
              }
              const blob = await get(
                '/git/blobs/' + e.sha,
                z.object({ encoding: z.literal('base64'), content: z.string() }),
                2 * limits.fileBytes,
              )
              const bytes = Buffer.from(blob.content, 'base64')
              if (bytes.length !== e.size || bytes.includes(0))
                throw fail('Binary or size-inconsistent source was encountered.')
              let content: string
              try {
                content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
              } catch {
                throw fail('Only UTF-8 source is supported.')
              }
              decoded.set(e.sha, content)
              return { path: e.path, content }
            }),
          )),
        )
      }
      revisions.push({
        ref: labels[i],
        revision: commit.sha,
        files: files.slice(0, sources.length),
        configs: files.slice(sources.length),
        skipped: blobs.length - sources.length,
      })
    }
    return revisions
  } catch (e) {
    if (e instanceof Problem) throw e
    if (signal.aborted || (e instanceof Error && ['TimeoutError', 'AbortError'].includes(e.name)))
      throw new Problem(
        502,
        'GITHUB_TIMEOUT',
        'GitHub import timed out. Try again with a smaller repository.',
      )
    throw new Problem(
      502,
      'GITHUB_UNAVAILABLE',
      'GitHub returned unexpected data or could not be reached. Retry the import.',
    )
  } finally {
    cancel.abort()
  }
}
