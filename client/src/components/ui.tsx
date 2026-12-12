import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  GitBranch,
  LoaderCircle,
  Search,
} from 'lucide-react'
export function Pending() {
  return (
    <p className="notice" role="status">
      <LoaderCircle className="spin" size={16} /> Loading workspace data…
    </p>
  )
}
export function Failure({ error, retry }: { error: Error | null; retry?: () => void }) {
  if (!error) return null
  return (
    <div className="failure" role="alert">
      <AlertCircle size={17} />
      <span>{error.message}</span>
      {retry && (
        <button type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  )
}
export function Head({
  title,
  description,
  actions,
}: {
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <header className="heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  )
}
export function PanelTitle({
  icon,
  title,
  aside,
}: {
  icon: ReactNode
  title: string
  aside?: ReactNode
}) {
  return (
    <div className="panel-title">
      <h2>
        {icon}
        {title}
      </h2>
      {aside}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <FileSearch size={22} />
      </div>
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  )
}
export function NeedRepo() {
  return (
    <section className="panel">
      <Empty title="Choose a repository to begin">
        <p>Load the checkout sample or import two public GitHub revisions.</p>
        <Link className="btn" to="/repositories">
          <Boxes size={15} />
          Repositories
          <ArrowRight size={14} />
        </Link>
      </Empty>
    </section>
  )
}
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={'badge ' + tone}>{children}</span>
}
export function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (s: string) => void
  label: string
}) {
  return (
    <label className="search">
      <Search size={15} />
      <input
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
export function Pager({
  page,
  limit,
  total,
  setPage,
}: {
  page: number
  limit: number
  total: number
  setPage: (n: number) => void
}) {
  return total > limit ? (
    <div className="pager">
      <button aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
        <ChevronLeft />
      </button>
      Page {page} of {Math.ceil(total / limit)}
      <button
        aria-label="Next page"
        disabled={page * limit >= total}
        onClick={() => setPage(page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  ) : null
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button aria-label="Close dialog" onClick={close}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function TraceMark() {
  return <img className="brand-mark" src="/mark.svg" width="32" height="32" alt="" />
}
export function RevPair({ base, target }: { base: string; target: string }) {
  return (
    <span className="revpair">
      <GitBranch size={13} />
      {base}
      <ArrowRight size={12} />
      {target}
    </span>
  )
}
export const date = (s: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(s))
