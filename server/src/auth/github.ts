import { createHash, randomBytes } from 'node:crypto'
import type { Request, Router } from 'express'
import { z } from 'zod'
import type { Hosting } from '../config.js'
import type { Identity } from './scope.js'
import { boundedJson } from '../github/provider.js'
import { Problem } from '../lib/errors.js'

declare module 'express-session' {
  interface SessionData {
    github?: { state: string; verifier: string; until: number }
  }
}
const random = () => randomBytes(32).toString('base64url')
const save = (req: Request) =>
  new Promise<void>((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())))
const callback = z.object({ code: z.string().min(1).max(512), state: z.string().length(43) })

export function githubSignIn(
  router: Router,
  host: Hosting,
  establish: (req: Request, id: Identity) => Promise<void>,
) {
  const oauth = host.github
  if (!oauth) return
  const redirect = host.origin + '/api/v1/auth/github/callback'
  const request = oauth.request ?? fetch
  router.post('/auth/github', async (req, res) => {
    z.object({}).strict().parse(req.body)
    if (req.session.identity)
      throw new Problem(409, 'SESSION_ACTIVE', 'Sign out before switching accounts.')
    const state = random(),
      verifier = random()
    req.session.github = { state, verifier, until: Date.now() + 10 * 60000 }
    req.session.cookie.maxAge = 10 * 60000
    await save(req)
    const params = new URLSearchParams({
      client_id: oauth.clientId,
      redirect_uri: redirect,
      scope: '',
      state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    res.json({ success: true, data: { url: 'https://github.com/login/oauth/authorize?' + params } })
  })
  router.get('/auth/github/callback', async (req, res) => {
    const fail = () => res.redirect(303, host.origin + '/?oauth=failed')
    const pending = req.session.github
    const parsed = callback.safeParse(req.query)
    if (
      !pending ||
      req.session.identity ||
      !parsed.success ||
      parsed.data.state !== pending.state ||
      pending.until <= Date.now()
    )
      return fail()
    delete req.session.github
    await save(req)
    try {
      const exchange = await request('https://github.com/login/oauth/access_token', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        headers: { Accept: 'application/json' },
        body: new URLSearchParams({
          client_id: oauth.clientId,
          client_secret: oauth.clientSecret,
          code: parsed.data.code,
          redirect_uri: redirect,
          code_verifier: pending.verifier,
        }),
      })
      if (!exchange.ok) return fail()
      const { access_token } = z
        .object({ access_token: z.string().min(1) })
        .parse(await boundedJson(exchange, 16384))
      // Use the authorization only to establish identity. Never persist the provider token.
      const response = await request('https://api.github.com/user', {
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: 'Bearer ' + access_token,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'TracePilot',
        },
      })
      if (!response.ok) return fail()
      const user = z
        .object({ id: z.number().int().positive(), login: z.string().regex(/^[\w-]{1,100}$/) })
        .parse(await boundedJson(response, 65536))
      await establish(req, {
        owner: 'github:' + user.id,
        name: '@' + user.login,
        guest: false,
        githubLogin: user.login,
        expires: Date.now() + 7 * 86400000,
      })
      res.redirect(303, host.origin + '/')
    } catch {
      fail()
    }
  })
}
