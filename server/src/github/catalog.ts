import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { scope } from '../auth/scope.js'
import { Problem } from '../lib/errors.js'
import { githubReader, repositorySlug, reference } from './provider.js'

const page = z.coerce.number().int().min(1).max(50).default(1)
const browse = z
  .object({
    page,
    mode: z.enum(['owner', 'search']),
    q: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9_. -]*$/),
  })
  .strict()
const list = z
  .object({
    page,
    repository: z.string().max(256),
    kind: z.enum(['branches', 'pulls']),
    state: z.enum(['open', 'closed']).default('open'),
  })
  .strict()
const visibility = z.object({ private: z.boolean(), visibility: z.string().optional() })
function isPublic(repo: z.infer<typeof visibility>) {
  return !repo.private && (!repo.visibility || repo.visibility === 'public')
}
const repos = z.array(
  visibility.extend({
    full_name: z.string(),
    description: z.string().nullish(),
    language: z.string().nullish(),
  }),
)

export async function catalog(
  section: 'repositories' | 'options',
  query: unknown,
  request: typeof fetch = fetch,
) {
  const get = githubReader('https://api.github.com', AbortSignal.timeout(15000), request)
  if (section === 'repositories') {
    const { mode, q, page } = browse.parse(query)
    if (mode === 'owner' && !/^[a-zA-Z0-9][\w-]*$/.test(q))
      throw new Problem(400, 'OWNER', 'Use a GitHub username or organization.')
    const pageQuery = 'per_page=20&page=' + page
    const found =
      mode === 'owner'
        ? await get(
            '/users/' + encodeURIComponent(q) + '/repos?sort=updated&type=owner&' + pageQuery,
            repos,
          )
        : (
            await get(
              '/search/repositories?q=' +
                encodeURIComponent(q + ' in:name is:public') +
                '&' +
                pageQuery,
              z.object({ items: repos }),
            )
          ).items
    return {
      items: found.filter(isPublic).map((r) => ({
        slug: r.full_name,
        description: r.description?.slice(0, 130),
        language: r.language,
      })),
      more: found.length === 20 && page < 50,
    }
  }
  const { repository, kind, state, page: current } = list.parse(query)
  const root = '/repos/' + repositorySlug(repository)
  const repo = await get(root, visibility.extend({ default_branch: z.string() }))
  if (!isPublic(repo)) throw new Problem(403, 'PUBLIC_ONLY', 'Choose a public repository.')
  const pageQuery = 'per_page=20&page=' + current
  if (kind === 'branches') {
    const branches = await get(
      root + '/branches?' + pageQuery,
      z.array(z.object({ name: z.string() })),
    )
    return {
      items: branches.map((b) => b.name).filter((name) => reference.safeParse(name).success),
      defaultBranch: repo.default_branch,
      more: branches.length === 20 && current < 50,
    }
  }
  const prs = await get(
    root + '/pulls?state=' + state + '&sort=updated&' + pageQuery,
    z.array(
      z.object({
        number: z.number().int().positive(),
        title: z.string(),
        head: z.object({ ref: z.string(), repo: visibility.nullable() }),
        base: z.object({ ref: z.string() }),
      }),
    ),
    4194304,
  )
  return {
    items: prs
      .filter((p) => p.head.repo && isPublic(p.head.repo))
      .map((p) => ({
        number: p.number,
        title: p.title.slice(0, 200),
        from: p.head.ref,
        to: p.base.ref,
      })),
    more: prs.length === 20 && current < 50,
  }
}

export function catalogRouter() {
  const router = Router()
  router.use(
    rateLimit({
      windowMs: 60000,
      limit: 40,
      handler: (_req, _res, next) =>
        next(new Problem(429, 'BROWSE_LIMIT', 'Wait a minute before browsing GitHub again.')),
    }),
  )
  for (const section of ['repositories', 'options'] as const) {
    router.get('/' + section, async (req, res) => {
      if (scope.getStore()?.guest)
        throw new Problem(403, 'ACCOUNT_REQUIRED', 'Sign in to browse GitHub.')
      try {
        const data = await catalog(section, req.query)
        res.json({ success: true, data })
      } catch (e) {
        if (e instanceof Problem || e instanceof z.ZodError) throw e
        throw new Problem(
          502,
          'GITHUB_UNAVAILABLE',
          'Could not load GitHub. Try again or enter a URL manually.',
        )
      }
    })
  }
  return router
}
