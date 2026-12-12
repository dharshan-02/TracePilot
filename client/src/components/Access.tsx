import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, useRead } from '../lib/api'
import { Failure, Pending, TraceMark } from './ui'
type Access = { mode: 'local' | 'hosted'; user: { name: string; guest: boolean } | null }
export function AccessGate({
  children,
}: {
  children: (name?: string, logout?: () => void) => ReactNode
}) {
  const cache = useQueryClient(),
    q = useRead<Access>('/auth/me'),
    [form, setForm] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error | null>(null)
  useEffect(() => {
    const expired = () => {
      cache.clear()
      window.location.assign('/')
    }
    window.addEventListener('tracepilot:expired', expired)
    return () => window.removeEventListener('tracepilot:expired', expired)
  }, [cache])
  async function action(which: string) {
    setBusy(true)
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
      setBusy(false)
    }
  }
  if (q.isPending) return <Pending />
  if (q.error) return <Failure error={q.error} retry={q.refetch} />
  if (q.data.mode === 'local') return children()
  if (q.data.user)
    return (
      <>
        {children(q.data.user.name, () => {
          void action('logout')
        })}
        <Failure error={error} />
      </>
    )
  return (
    <main className="access">
      <div className="brand">
        <TraceMark />
        TracePilot
      </div>
      <section className="panel panel-content">
        <h1>Review a code change</h1>
        <p>
          Open a private, two-hour demo workspace to explore the checkout fixture and compare
          revisions.
        </p>
        <button className="primary" disabled={busy} onClick={() => action('guest')}>
          {busy ? 'Opening workspace…' : 'Try the demo'}
        </button>
        <hr />
        <h2>{form === 'login' ? 'Sign in' : 'Create an account'}</h2>
        <p>Save your workspace and import public repositories with an account.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void action(form)
          }}
        >
          <label>
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password (at least 12 characters)
            <input
              type="password"
              minLength={12}
              maxLength={128}
              required
              autoComplete={form === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <div className="actions">
            <button disabled={busy}>{form === 'login' ? 'Sign in' : 'Register'}</button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setForm(form === 'login' ? 'register' : 'login')
                setError(null)
              }}
            >
              {form === 'login' ? 'Create an account' : 'Use existing account'}
            </button>
          </div>
        </form>
        <Failure error={error} />
      </section>
    </main>
  )
}
