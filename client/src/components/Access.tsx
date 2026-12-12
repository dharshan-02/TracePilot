import { createContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  Github,
  LoaderCircle,
  LockKeyhole,
} from 'lucide-react'
import { api, useRead } from '../lib/api'
import { Failure, TraceMark } from './ui'
import './access.css'

export type User = { githubLogin?: string; name: string; guest: boolean; expiresAt?: number }
export type Access = { githubEnabled?: boolean; mode: 'local' | 'hosted'; user: User | null }
type Action = 'github' | 'guest' | 'login' | 'register' | 'logout'
export const GuestContext = createContext(false)

import { TraceScene } from './TraceScene'
export function AccessGate({
  children,
}: {
  children: (user?: User, logout?: () => void, leaving?: boolean) => ReactNode
}) {
  const cache = useQueryClient(),
    q = useRead<Access>('/auth/me')
  const [register, setRegister] = useState(false)
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState<Action | null>(null)
  const [demoError, setDemoError] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [expired] = useState(() => new URLSearchParams(window.location.search).has('expired'))
  useEffect(() => {
    const end = () => {
      cache.clear()
      window.location.replace('/?expired')
    }
    window.addEventListener('tracepilot:expired', end)
    return () => window.removeEventListener('tracepilot:expired', end)
  }, [cache])
  async function action(which: Action) {
    if (busy) return
    setBusy(which)
    setDemoError(which === 'guest')
    setError(null)
    try {
      if (which === 'github') {
        const result = await api<{ url: string }>('/auth/github', 'POST', {})
        const destination = new URL(result.url)
        if (
          destination.origin !== 'https://github.com' ||
          destination.pathname !== '/login/oauth/authorize'
        )
          throw new Error('Unexpected authorization address.')
        window.location.assign(destination.href)
        return
      }
      await api(
        '/auth/' + which,
        'POST',
        which === 'guest' || which === 'logout' ? {} : { email, password },
      )
      if (which === 'guest') {
        await api('/repositories/demo', 'POST', {})
        window.location.replace('/')
      } else window.location.replace('/')
    } catch (e) {
      setError(e as Error)
      setBusy(null)
    }
  }
  if (q.isPending || q.error)
    return (
      <main className="connecting">
        <div className="brand">
          <TraceMark />
          TracePilot
        </div>
        {q.error ? (
          <Failure error={q.error} retry={q.refetch} />
        ) : (
          <p role="status">
            <LoaderCircle className="spin" size={16} /> Connecting to your workspace…
          </p>
        )}
        <small>The first connection after inactivity can take about a minute.</small>
      </main>
    )
  if (q.data.mode === 'local') return children()
  if (q.data.user)
    return (
      <GuestContext.Provider value={q.data.user.guest}>
        {children(
          q.data.user,
          () => {
            void action('logout')
          },
          busy === 'logout',
        )}
        {error && (
          <div className="session-error">
            <Failure error={error} retry={() => void action('logout')} />
          </div>
        )}
      </GuestContext.Provider>
    )
  return (
    <div className="entry">
      <header className="entry-bar">
        <div className="brand">
          <TraceMark />
          TracePilot
        </div>
        <a href="https://github.com/dharshan-02/TracePilot" target="_blank" rel="noreferrer">
          <Github size={17} /> GitHub <ArrowUpRight size={14} />
        </a>
      </header>
      <main className="entry-content">
        <section className="intro">
          <div className="kicker">
            <span className="pulse-dot" /> Change impact analysis
          </div>
          <h1>
            Understand the impact
            <br />
            <em>before you ship.</em>
          </h1>
          <p>
            Review a GitHub pull request or compare two revisions. Trace dependencies across
            JavaScript and TypeScript, then see which tests to run.
          </p>
          <div className="demo-action">
            <button className="primary" disabled={!!busy} onClick={() => void action('guest')}>
              {busy === 'guest' ? 'Opening workspace…' : 'Try the demo'}
              <ArrowRight size={17} />
            </button>
            <span>2 hours per session · Restart anytime</span>
          </div>
          {error && demoError && <Failure error={error} />}
          <TraceScene labels />
        </section>
        <section className="account-panel panel">
          <h2>{register ? 'Create an account' : 'Sign in'}</h2>
          <p>
            {register
              ? 'Start your own workspace for public GitHub repositories.'
              : 'Import public GitHub repositories and keep your review history.'}
          </p>
          {q.data.githubEnabled && (
            <>
              <button
                className="github-signin"
                disabled={!!busy}
                onClick={() => void action('github')}
              >
                <Github size={18} />
                {busy === 'github' ? 'Opening GitHub…' : 'Continue with GitHub'}
              </button>
              <div className="signin-or">or use email</div>
            </>
          )}
          {new URLSearchParams(window.location.search).get('oauth') === 'failed' && (
            <p role="alert" className="warning">
              GitHub sign-in was cancelled or expired. Try again or use email.
            </p>
          )}
          {expired && (
            <p role="status" className="warning">
              Your session ended. Sign in again or open a new demo.
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void action(register ? 'register' : 'login')
            }}
          >
            <label>
              Email
              <input
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label htmlFor="password">Password</label>
            <div className="password-input">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                required
                minLength={12}
                maxLength={128}
                autoComplete={register ? 'new-password' : 'current-password'}
                value={password}
                placeholder={register ? 'At least 12 characters' : 'Enter your password'}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {register && <small>Use 12 to 128 characters.</small>}
            {!demoError && <Failure error={error} />}
            <button className="account-submit" disabled={!!busy}>
              {busy === 'login' || busy === 'register'
                ? 'Please wait…'
                : register
                  ? 'Create account'
                  : 'Sign in'}
              <ArrowRight size={16} />
            </button>
          </form>
          <div className="account-switch">
            {register ? 'Already registered?' : 'New to TracePilot?'}
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                setRegister(!register)
                setShow(false)
                setPassword('')
                setError(null)
              }}
            >
              {register ? 'Sign in' : 'Create an account'}
            </button>
          </div>
          <div className="privacy-note">
            <LockKeyhole size={13} /> Source is analyzed without running your code.
          </div>
        </section>
      </main>
    </div>
  )
}
