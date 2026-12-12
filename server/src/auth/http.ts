import { githubSignIn } from './github.js'
import type { Hosting } from '../config.js'
import express, { type Request } from 'express'
import session from 'express-session'
import MongoStore from 'connect-mongo'
import mongoose from 'mongoose'
import { rateLimit } from 'express-rate-limit'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { z } from 'zod'
import { Problem } from '../lib/errors.js'
import { scope, type Identity } from './scope.js'
declare module 'express-session' {
  interface SessionData {
    identity?: Identity
  }
}
const users = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    salt: { type: String, required: true },
    hash: { type: String, required: true },
  },
  { timestamps: true, versionKey: false, collection: 'accounts' },
)
const Account = mongoose.model('Account', users)
export async function prepareAccounts() {
  await Account.init()
}
const derive = promisify(scrypt)
const credentials = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((s) => s.toLowerCase()),
    password: z.string().min(12).max(128),
  })
  .strict()
const cookie = '__Host-tracepilot'
async function establish(req: Request, identity: Identity) {
  await new Promise<void>((resolve, reject) =>
    req.session.regenerate((e) => (e ? reject(e) : resolve())),
  )
  req.session.identity = identity
  req.session.cookie.maxAge = identity.expires - Date.now()
  await new Promise<void>((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())))
}
export function publicAuth(host: Hosting) {
  const { secret } = host
  if (secret.length < 32) throw Error('Session signing secret is too short.')
  const router = express.Router()
  const store = MongoStore.create({
    client: mongoose.connection.getClient(),
    dbName: mongoose.connection.name,
    collectionName: 'sessions',
    transformId: (id) => createHash('sha256').update(id).digest('hex'),
  })
  router.use(
    session({
      name: cookie,
      secret,
      store,
      resave: false,
      saveUninitialized: false,
      proxy: true,
      cookie: { secure: true, httpOnly: true, sameSite: 'lax', path: '/' },
    }),
  )
  router.use(
    '/auth',
    rateLimit({
      limit: 60,
      windowMs: 60000,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: (_q, _r, next) =>
        next(new Problem(429, 'AUTH_LIMIT', 'Too many requests. Please try again later.')),
    }),
  )
  router.get('/auth/me', (req, res) => {
    const id = req.session.identity
    res.json({
      success: true,
      data: {
        mode: 'hosted',
        githubEnabled: Boolean(host.github),
        user:
          id && id.expires > Date.now()
            ? { name: id.name, guest: id.guest, expiresAt: id.expires, githubLogin: id.githubLogin }
            : null,
      },
    })
  })
  router.post('/auth/logout', async (req, res) => {
    await new Promise<void>((resolve, reject) =>
      req.session.destroy((e) => (e ? reject(e) : resolve())),
    )
    res
      .clearCookie(cookie, { path: '/', secure: true, httpOnly: true, sameSite: 'lax' })
      .sendStatus(204)
  })
  router.use(
    '/auth',
    rateLimit({
      limit: 20,
      windowMs: 15 * 60000,
      handler: (_q, _r, next) =>
        next(new Problem(429, 'AUTH_LIMIT', 'Too many sign-in attempts. Try again later.')),
    }),
  )
  githubSignIn(router, host, establish)
  router.post('/auth/guest', async (req, res) => {
    z.object({})
      .strict()
      .parse(req.body ?? {})
    const identity = {
      owner: 'guest:' + randomBytes(20).toString('hex'),
      name: 'Demo reviewer',
      guest: true,
      expires: Date.now() + 2 * 3600000,
    }
    await establish(req, identity)
    res.status(201).json({ success: true, data: { name: identity.name, guest: true } })
  })
  for (const action of ['register', 'login'] as const) {
    router.post('/auth/' + action, async (req, res) => {
      const { email, password } = credentials.parse(req.body)
      let account = await Account.findOne({ email })
      const salt =
        action === 'register'
          ? randomBytes(16).toString('hex')
          : (account?.salt ?? '00000000000000000000000000000000')
      const hash = (await derive(password, salt, 64)) as Buffer
      if (action === 'register') {
        if (account) throw new Problem(409, 'ACCOUNT_EXISTS', 'Unable to register with this email.')
        account = await Account.create({ email, salt, hash: hash.toString('hex') })
      } else if (!account || !timingSafeEqual(hash, Buffer.from(account.hash, 'hex')))
        throw new Problem(401, 'SIGN_IN_FAILED', 'Check your email and password.')
      const identity = {
        owner: 'account:' + account._id,
        name: account.email,
        guest: false,
        expires: Date.now() + 7 * 86400000,
      }
      await establish(req, identity)
      res
        .status(action === 'register' ? 201 : 200)
        .json({ success: true, data: { name: identity.name, guest: false } })
    })
  }
  router.use((req, _res, next) => {
    const id = req.session.identity
    if (!id || id.expires <= Date.now())
      return next(new Problem(401, 'SIGN_IN', 'Your workspace session has ended. Sign in again.'))
    if (id.guest && /^\/repositories\/import\/?$/i.test(req.path))
      return next(
        new Problem(403, 'ACCOUNT_REQUIRED', 'Create an account to import public repositories.'),
      )
    scope.run(id, next)
  })
  return router
}
