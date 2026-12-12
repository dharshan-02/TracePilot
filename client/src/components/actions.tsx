import { GuestContext } from './Access'
import { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownToLine, FlaskConical, Plus, GitPullRequest, GitCompareArrows } from 'lucide-react'
import { api, useAction, useRead } from '../lib/api'
import type { Repository, Snapshot, SavedReport } from '../lib/types'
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
    [pull, setPull] = useState(false),
    [url, setUrl] = useState(''),
    [repository, setRepo] = useState(''),
    [baseRef, setBase] = useState(''),
    [targetRef, setTarget] = useState(''),
    [error, setError] = useState('')
  const action = useAction(
    async () => {
      const repo = await api<Repository>(
        '/repositories/import',
        'POST',
        pull ? { pullRequestUrl: url.trim() } : { repository, baseRef, targetRef },
      )
      const root = '/repositories/' + repo._id
      if (!pull) return root
      try {
        const [base, head] = await api<Snapshot[]>(root + '/snapshots')
        const report = await api<SavedReport>(root + '/analyses', 'POST', {
          baselineSnapshotId: base._id,
          targetSnapshotId: head._id,
        })
        return '/reports/' + report._id
      } catch (err) {
        throw new Error(
          'Pull request indexed. Open it in Repositories to retry the comparison. ' +
            (err as Error).message,
          { cause: err },
        )
      }
    },
    (path) => {
      close()
      nav(path)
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
          if (pull) {
            if (
              !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d{0,8}(?:\/files)?\/?$/.test(
                url.trim(),
              ) ||
              url.includes('..')
            ) {
              setError('Enter a GitHub pull request URL ending in /pull/123.')
              return
            }
            setError('')
            action.mutate(undefined)
            return
          }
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
        <div className="source-switch">
          {(
            [
              ['Compare refs', GitCompareArrows],
              ['Pull request', GitPullRequest],
            ] as const
          ).map(([name, Icon], i) => (
            <button
              type="button"
              key={name}
              aria-pressed={pull === Boolean(i)}
              disabled={action.isPending}
              onClick={() => {
                setPull(Boolean(i))
                action.reset()
                setError('')
              }}
            >
              <Icon size={15} />
              {name}
            </button>
          ))}
        </div>
        {pull ? (
          <>
            <p>
              Review the changes introduced by a public pull request, from its merge base to its
              head commit.
            </p>
            <label>
              GitHub pull request URL
              <input
                type="url"
                autoFocus
                required
                maxLength={300}
                placeholder="https://github.com/owner/repo/pull/123"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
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
          </>
        )}
        <p className="hint">
          {bounds.data && (
            <>
              Up to {bounds.data.files} files and{' '}
              {Number((bounds.data.totalBytes / 1048576).toFixed(2))} MiB per revision.{' '}
            </>
          )}{' '}
          {pull
            ? 'The report saves the current revision pair.'
            : 'Branches and tags are pinned to commit SHAs.'}{' '}
          TypeScript paths are read from the source tree.
        </p>
        <Failure error={error ? new Error(error) : action.error} />
        <button className="primary" disabled={action.isPending}>
          <ArrowDownToLine size={16} />
          {action.isPending
            ? 'Fetching and indexing…'
            : pull
              ? 'Analyze pull request'
              : 'Import revisions'}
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
