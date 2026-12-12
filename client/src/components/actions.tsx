import { GuestContext } from './Access'
import { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownToLine, FlaskConical, Plus } from 'lucide-react'
import { api, useAction, useRead } from '../lib/api'
import type { Repository } from '../lib/types'
import { Failure, Modal } from './ui'
export function LoadDemo({ primary = false }: { primary?: boolean }) {
  const nav = useNavigate(),
    action = useAction(
      () => api<Repository>('/repositories/demo', 'POST', {}),
      (repo) => nav('/analysis?repo=' + repo._id),
    )
  return (
    <>
      <button
        className={primary ? 'primary' : ''}
        disabled={action.isPending}
        onClick={() => action.mutate(undefined)}
      >
        <FlaskConical size={16} />
        {action.isPending ? 'Indexing sample…' : 'Load demo'}
      </button>
      <Failure error={action.error} />
    </>
  )
}
export function ImportButton({ primary = false }: { primary?: boolean }) {
  const [open, setOpen] = useState(false)
  const guest = useContext(GuestContext)
  if (guest)
    return <span className="guest-note">Sign in with an account to import from GitHub.</span>
  return (
    <>
      <button className={primary ? 'primary' : ''} onClick={() => setOpen(true)}>
        <Plus size={16} />
        Import repository
      </button>
      {open && <ImportForm close={() => setOpen(false)} />}
    </>
  )
}
function ImportForm({ close }: { close: () => void }) {
  const bounds = useRead<{ files: number; totalBytes: number }>('/import-limits')
  const nav = useNavigate(),
    [repository, setRepo] = useState(''),
    [baseRef, setBase] = useState(''),
    [targetRef, setTarget] = useState(''),
    [error, setError] = useState('')
  const action = useAction(
    () => api<Repository>('/repositories/import', 'POST', { repository, baseRef, targetRef }),
    (r) => {
      close()
      nav('/repositories/' + r._id)
    },
  )
  return (
    <Modal
      title="Import public repository"
      close={() => {
        if (!action.isPending) close()
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (
            !/^(https:\/\/github\.com\/)?[\w-]+\/[\w.-]+\/?$/.test(repository) ||
            repository.includes('..')
          ) {
            setError('Enter a GitHub owner/repository or canonical HTTPS URL.')
            return
          }
          if (baseRef === targetRef) {
            setError('Choose two different revisions.')
            return
          }
          setError('')
          action.mutate(undefined)
        }}
      >
        <p>Index two revisions of a public JavaScript or TypeScript repository.</p>
        <label>
          GitHub repository
          <input
            required
            autoFocus
            value={repository}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="owner/repository"
          />
        </label>
        <div className="form-pair">
          <label>
            Baseline ref
            <input
              required
              value={baseRef}
              onChange={(e) => setBase(e.target.value)}
              placeholder="v1.0.0"
            />
          </label>
          <label>
            Target ref
            <input
              required
              value={targetRef}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="main"
            />
          </label>
        </div>
        <p className="hint">
          {bounds.data && (
            <>
              Up to {bounds.data.files} files and{' '}
              {Number((bounds.data.totalBytes / 1048576).toFixed(2))} MiB per revision.{' '}
            </>
          )}{' '}
          Branches and tags are pinned to commit SHAs.
        </p>
        <Failure error={error ? new Error(error) : action.error} />
        <button className="primary" disabled={action.isPending}>
          <ArrowDownToLine size={16} />
          {action.isPending ? 'Fetching and indexing…' : 'Import revisions'}
        </button>
      </form>
    </Modal>
  )
}
export function DeleteButton({
  path,
  label,
  detail,
  done,
}: {
  path: string
  label: string
  detail: string
  done?: () => void
}) {
  const [open, setOpen] = useState(false),
    action = useAction(
      () => api(path, 'DELETE'),
      () => {
        setOpen(false)
        done?.()
      },
      true,
    )
  return (
    <>
      <button className="danger-link" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <Modal
          title={label + '?'}
          close={() => {
            if (!action.isPending) setOpen(false)
          }}
        >
          <p>{detail}</p>
          <Failure error={action.error} />
          <div className="actions">
            <button autoFocus disabled={action.isPending} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              className="danger"
              disabled={action.isPending}
              onClick={() => action.mutate(undefined)}
            >
              {action.isPending ? 'Deleting…' : 'Confirm deletion'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
