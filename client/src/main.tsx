import {
  StrictMode,
  useRef,
  useEffect,
  useState,
  lazy,
  Suspense,
  Component,
  type ReactNode,
} from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import {
  Box,
  Boxes,
  ChevronRight,
  Command,
  Database,
  GitCompareArrows,
  History as HistoryIcon,
  LayoutDashboard,
  Menu,
  LogOut,
  PanelLeft,
  ChevronUp,
  Monitor,
  Network,
  CircleUserRound,
  SquareTerminal,
  X,
} from 'lucide-react'
import '@fontsource-variable/geist'
import { AccessGate, type User } from './components/Access'
import { Profile, SessionTime, useMotionPreference } from './features/Profile'
import { TraceMark, Empty, Modal } from './components/ui'
import { Overview } from './features/Overview'
import { Repositories, RepositoryDetail } from './features/Repositories'

import { History } from './features/History'
import './styles.css'
const Analysis = lazy(() => import('./features/Analysis').then((m) => ({ default: m.Analysis })))
const ReportPage = lazy(() =>
  import('./features/Analysis').then((m) => ({ default: m.ReportPage })),
)
const Explorer = lazy(() => import('./features/Explorer').then((m) => ({ default: m.Explorer })))
const pages = [
  { path: '/', name: 'Overview', icon: LayoutDashboard },
  { path: '/repositories', name: 'Repositories', icon: Boxes },
  { path: '/explorer', name: 'Dependency explorer', icon: Network },
  { path: '/analysis', name: 'Change analysis', icon: GitCompareArrows },
  { path: '/history', name: 'History', icon: HistoryIcon },
]
function Shell({ user, logout, leaving }: { user?: User; logout?: () => void; leaving?: boolean }) {
  const name = user?.name,
    guest = user?.guest
  const motion = useMotionPreference()
  const [collapsed, setCollapsed] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  function requestLogout() {
    setOpen(false)
    if (guest) setConfirmExit(true)
    else logout?.()
  }
  function closeDrawer() {
    setOpen(false)
    // Restore focus after React removes inert from the main content.
    window.requestAnimationFrame(() => toggle.current?.focus())
  }
  const { pathname } = useLocation(),
    [open, setOpen] = useState(false)
  const profileTitle = guest ? 'Demo session' : 'My profile'
  const active =
    pathname === '/profile' && user
      ? profileTitle
      : pathname.startsWith('/reports')
        ? 'Change analysis'
        : (pages.find((p) => (p.path === '/' ? pathname === '/' : pathname.startsWith(p.path)))
            ?.name ?? 'Page')
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const r = await fetch('/health')
      if (!r.ok) throw new Error()
      return (await r.json()).ready as boolean
    },
    refetchInterval: 30000,
    retry: false,
  })
  useEffect(() => {
    document.title = active + ' · TracePilot'
    window.scrollTo(0, 0)
  }, [active, pathname])
  useEffect(() => {
    if (!open) return
    closeButton.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer()
    }
    const screen = window.matchMedia('(max-width: 800px)')
    const reset = () => setOpen(false)
    window.addEventListener('keydown', key)
    screen.addEventListener('change', reset)
    return () => {
      window.removeEventListener('keydown', key)
      screen.removeEventListener('change', reset)
    }
  }, [open])
  return (
    <div className={'shell' + (collapsed ? ' folded' : '') + (open ? ' drawer-visible' : '')}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <button
        className="scrim"
        aria-label="Dismiss navigation"
        tabIndex={-1}
        aria-hidden={!open}
        onClick={closeDrawer}
      />
      <aside id="navigation-panel" className={'sidebar ' + (open ? 'opened' : '')}>
        <div className="sidebar-brand">
          <Link className="brand" to="/" onClick={() => setOpen(false)}>
            <TraceMark />
            TracePilot
          </Link>
          <button
            ref={closeButton}
            className="mobile-toggle"
            aria-label="Close navigation"
            onClick={closeDrawer}
          >
            <X size={18} />
          </button>
        </div>
        <div className="workspace-card">
          <span className="workspace-icon">
            <SquareTerminal size={18} />
          </span>
          <span>
            <strong>
              {guest ? 'Demo workspace' : name ? 'Private workspace' : 'Local workspace'}
            </strong>
            {guest ? (
              <SessionTime expiresAt={user?.expiresAt} />
            ) : (
              <small>{name ? 'Personal account' : 'Engineering'}</small>
            )}
          </span>
          <Monitor size={14} />
        </div>
        <p className="nav-label">Workspace</p>
        <nav aria-label="Main navigation">
          {pages.map((p) => (
            <NavLink
              key={p.path}
              end={p.path === '/'}
              to={p.path}
              className={({ isActive }) =>
                isActive || (p.path === '/analysis' && pathname.startsWith('/reports'))
                  ? 'nav-item active'
                  : 'nav-item'
              }
              onClick={() => setOpen(false)}
            >
              <p.icon size={17} />
              {p.name}
            </NavLink>
          ))}
        </nav>
        {user && logout ? (
          <div className="sidebar-session">
            <NavLink
              to="/profile"
              className="profile-link"
              onClick={() => setOpen(false)}
              aria-label={profileTitle}
            >
              <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
              <span>
                <strong>{profileTitle}</strong>
                <small>{name}</small>
              </span>
              <ChevronUp size={14} />
            </NavLink>
            <button className="sidebar-logout" disabled={leaving} onClick={requestLogout}>
              <LogOut size={16} />
              {leaving ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        ) : (
          <div className="sidebar-foot">
            <span className="workspace-icon">
              <Command size={17} />
            </span>
            <span>
              <strong>TracePilot</strong>
              <small>Local edition</small>
            </span>
          </div>
        )}
      </aside>
      {confirmExit && (
        <Modal title="Leave this demo?" close={() => setConfirmExit(false)}>
          <p>
            You won’t be able to reopen these guest reports. Download any you need before leaving.
            You can start a fresh demo anytime.
          </p>
          <div className="actions">
            <button autoFocus onClick={() => setConfirmExit(false)}>
              Stay in demo
            </button>
            <button
              className="primary"
              onClick={() => {
                setConfirmExit(false)
                logout?.()
              }}
            >
              End demo
            </button>
          </div>
        </Modal>
      )}
      <div className="main-wrap" inert={open}>
        <header className="topbar">
          <button
            className="sidebar-toggle"
            aria-controls="navigation-panel"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft size={17} />
          </button>
          <button
            ref={toggle}
            aria-controls="navigation-panel"
            className="mobile-toggle"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link className="desktop-icon" to="/">
            Workspace
          </Link>
          <ChevronRight className="desktop-icon" size={13} />
          <b>{active}</b>
          <span className={'db-status ' + (health.data && !health.error ? 'online' : '')}>
            <i />
            {health.isPending
              ? 'Connecting'
              : health.data && !health.error
                ? 'Database online'
                : 'Database offline'}
          </span>
          {logout && (
            <details
              className="account-menu"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.open = false
                  e.currentTarget.querySelector('summary')?.focus()
                }
              }}
            >
              <summary aria-label="Workspace account">
                <CircleUserRound size={19} />
                <span>{guest ? 'Demo' : 'Account'}</span>
              </summary>
              <div className="panel">
                <strong>{name}</strong>
                {guest && (
                  <small>
                    This workspace expires after two hours. Download reports before signing out.
                  </small>
                )}
                <Link
                  to="/profile"
                  className="textlink"
                  onClick={(e) => e.currentTarget.closest('details')?.removeAttribute('open')}
                >
                  {profileTitle}
                  <ChevronRight size={14} />
                </Link>
                <button
                  className="compact"
                  disabled={leaving}
                  onClick={(e) => {
                    e.currentTarget.closest('details')?.removeAttribute('open')
                    requestLogout()
                  }}
                >
                  Sign out
                </button>
              </div>
            </details>
          )}
        </header>
        <main id="main" key={pathname}>
          <Suspense fallback={<p role="status">Loading view…</p>}>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/repositories" element={<Repositories />} />
              <Route path="/repositories/:id" element={<RepositoryDetail />} />
              <Route path="/explorer" element={<Explorer />} />
              <Route path="/analysis" element={<Analysis />} />
              <Route path="/reports/:id" element={<ReportPage />} />
              <Route path="/history" element={<History />} />
              {user && <Route path="/profile" element={<Profile user={user} motion={motion} />} />}
              <Route
                path="*"
                element={
                  <Empty title="Page not found">
                    <Link to="/">Return to overview</Link>
                  </Empty>
                }
              />
            </Routes>
          </Suspense>
        </main>
        <footer>
          <span>
            <Box size={13} />
            TracePilot workspace
          </span>
          <span>
            <Database size={12} />
            {name ? 'Private workspace' : 'Local single-user mode'}
          </span>
        </footer>
      </div>
    </div>
  )
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main>
        <h1>Workspace could not be displayed</h1>
        <p>Reload to request fresh data.</p>
        <button onClick={() => window.location.assign('/')}>Reload overview</button>
      </main>
    ) : (
      this.props.children
    )
  }
}
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5000, refetchOnWindowFocus: false } },
})
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AccessGate>
            {(user, logout, leaving) => <Shell user={user} logout={logout} leaving={leaving} />}
          </AccessGate>
        </BrowserRouter>
      </QueryClientProvider>
    </Boundary>
  </StrictMode>,
)
