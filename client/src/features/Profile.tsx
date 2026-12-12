import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Boxes, Clock3, History, ShieldCheck, Sparkles, Timer } from 'lucide-react'
import type { User } from '../components/Access'
import { Head, PanelTitle, Failure, Pending } from '../components/ui'
import { useRead } from '../lib/api'
import type { Dashboard } from '../lib/types'

export function SessionTime({ expiresAt }: { expiresAt?: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = window.setInterval(update, 15000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  if (!expiresAt) return <small>2-hour session</small>
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 60000))
  const label = [
    remaining >= 60 && Math.floor(remaining / 60) + 'h',
    remaining % 60 > 0 && (remaining % 60) + 'm',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <small
      className={'session-time' + (remaining <= 15 ? ' ending' : '')}
      title={new Date(expiresAt).toLocaleString()}
    >
      <Timer size={12} />
      {remaining ? label + ' left' : 'Session ended'}
    </small>
  )
}

const motionKey = 'tracepilot.reduceMotion'
function initialMotion() {
  try {
    return localStorage.getItem(motionKey) === 'true'
  } catch {
    return false
  }
}
// Apply the device setting before the entry or workspace animations start.
document.documentElement.classList.toggle('less-motion', initialMotion())
export function useMotionPreference() {
  const [reduced, setReduced] = useState(initialMotion)
  useEffect(() => {
    document.documentElement.classList.toggle('less-motion', reduced)
  }, [reduced])
  function change(next: boolean) {
    setReduced(next)
    try {
      localStorage.setItem(motionKey, String(next))
    } catch {
      /* Keep the session preference when storage is disabled. */
    }
  }
  return { reduced, change }
}

export function Profile({
  user,
  motion,
}: {
  user: User
  motion: ReturnType<typeof useMotionPreference>
}) {
  const q = useRead<Dashboard>('/dashboard')
  return (
    <>
      <Head
        title={user.guest ? 'Demo session' : 'My profile'}
        description="Your workspace, session and display preferences."
      />
      <div className="profile-grid">
        <section className="panel">
          <PanelTitle
            icon={<ShieldCheck />}
            title={
              user.guest ? 'Guest access' : user.githubLogin ? 'GitHub account' : 'Email account'
            }
          />
          <div className="panel-content">
            <div className="identity">
              <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
              <strong>{user.name}</strong>
            </div>
            {user.expiresAt && (
              <p className="expiry">
                <Clock3 size={15} /> Session ends{' '}
                {new Date(user.expiresAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            )}
            <p>
              {user.guest
                ? 'Start a fresh demo anytime. Each session lasts two hours. Download reports before leaving or signing out.'
                : 'Your repositories and saved reports stay in this account when you sign out. Sign back in to continue.'}
            </p>
            {q.isPending ? (
              <Pending />
            ) : q.error ? (
              <Failure error={q.error} retry={q.refetch} />
            ) : (
              <>
                <Link className="profile-stat" to="/repositories">
                  <Boxes size={16} />
                  Repositories<strong>{q.data.repositories}</strong>
                  <ArrowUpRight size={15} />
                </Link>
                <Link className="profile-stat" to="/history">
                  <History size={16} />
                  Saved reports<strong>{q.data.reports}</strong>
                  <ArrowUpRight size={15} />
                </Link>
              </>
            )}
          </div>
        </section>
        <section className="panel">
          <PanelTitle icon={<Sparkles />} title="Display preferences" />
          <div className="panel-content">
            <label className="motion-option">
              Reduce motion
              <input
                type="checkbox"
                role="switch"
                checked={motion.reduced}
                onChange={(e) => motion.change(e.target.checked)}
              />
            </label>
            <p>
              Disable slide effects and animations in this browser. Your system’s reduced motion
              setting always takes priority.
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
