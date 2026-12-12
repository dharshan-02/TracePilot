import { createContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  FileCode2,
  GitBranch,
  Github,
  LoaderCircle,
  LockKeyhole,
} from 'lucide-react'
import { api, useRead } from '../lib/api'
import { Failure, TraceMark } from './ui'
import './access.css'

type User = { name: string; guest: boolean }
type Access = { mode: 'local' | 'hosted'; user: User | null }
type Action = 'guest' | 'login' | 'register' | 'logout'
export const GuestContext = createContext(false)

// This labeled illustration follows the import statements in the checkout fixture.
function ExampleTrace() {
  return (
    <figure className="trace-example">
      <figcaption>
        <GitBranch size={14} /> Checkout example <span>Importer → dependency</span>
      </figcaption>
      <svg
        viewBox="0 0 500 124"
        role="img"
        aria-label="The account and checkout routes import auth, which imports session."
      >
        <g fill="none" strokeWidth="1.6">
          <path
            stroke="#ae99ef"
            d="M139 30 H153 Q165 30 165 42 V50 Q165 62 177 62 H196 M139 94 H153 Q165 94 165 82 V74 Q165 62 177 62"
          />
          <path stroke="#eabe79" d="M306 62 H365" />
          <path stroke="#ae99ef" d="m189 57 6 5-6 5" />
          <path stroke="#eabe79" d="m358 57 6 5-6 5" />
        </g>
        {(
          [
            [2, 10, 137, 'account.ts', '#cfbcff', '#211f34'],
            [2, 74, 137, 'checkout.ts', '#cfbcff', '#211f34'],
            [198, 42, 108, 'auth.ts', '#ffd38e', '#29241e'],
            [367, 42, 131, 'session.ts', '#9fcaff', '#192a43'],
          ] as const
        ).map(([x, y, width, label, color, fill]) => (
          <g key={label} transform={'translate(' + x + ' ' + y + ')'} color={color}>
            <rect width={width} height="40" rx="8" fill={fill} stroke={color} strokeOpacity=".55" />
            <FileCode2 x={13} y={12} size={16} />
            <text x="36" y="25" fill={color} fontFamily="monospace" fontSize={14}>
              {label}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  )
}

export function AccessGate({
  children,
}: {
  children: (name?: string, logout?: () => void) => ReactNode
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
      await api(
        '/auth/' + which,
        'POST',
        which === 'guest' || which === 'logout' ? {} : { email, password },
      )
      if (which === 'guest') {
        const repo = await api<{ _id: string }>('/repositories/demo', 'POST', {})
        window.location.replace('/analysis?repo=' + repo._id)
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
        {children(q.data.user.name, () => {
          void action('logout')
        })}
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
            Compare two JavaScript or TypeScript revisions. Trace affected files, see why they
            matter and find existing tests to run.
          </p>
          <div className="demo-action">
            <button className="primary" disabled={!!busy} onClick={() => void action('guest')}>
              {busy === 'guest' ? 'Opening workspace…' : 'Try the demo'}
              <ArrowRight size={17} />
            </button>
            <span>No sign-up · Private for 2 hours</span>
          </div>
          {error && demoError && <Failure error={error} />}
          <ExampleTrace />
        </section>
        <section className="account-panel panel">
          <h2>{register ? 'Create an account' : 'Sign in'}</h2>
          <p>
            {register
              ? 'Start your own workspace for public GitHub repositories.'
              : 'Import public GitHub repositories and keep your review history.'}
          </p>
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
