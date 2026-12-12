import { useSearchParams } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { Boxes } from 'lucide-react'
import type { Repository, Page, Snapshot } from '../lib/types'
import { useRead } from '../lib/api'
import { NeedRepo, Pending, Failure, Pager } from './ui'
export function WorkspaceSelect({
  children,
}: {
  children: (repo: Repository, snapshots: Snapshot[]) => ReactNode
}) {
  const [params, setParams] = useSearchParams(),
    [page, setPage] = useState(1)
  const repos = useRead<Page<Repository>>('/repositories?limit=100&page=' + page)
  const ready = repos.data?.items.filter((r) => r.status === 'ready') ?? []
  const requested = params.get('repo'),
    specific = useRead<Repository>('/repositories/' + requested, !!requested)
  const repo = requested ? specific.data : ready[0]
  const snaps = useRead<Snapshot[]>(
    '/repositories/' + repo?._id + '/snapshots',
    repo?.status === 'ready',
  )
  if (repos.isPending || (requested && specific.isPending)) return <Pending />
  if (repos.error || specific.error)
    return (
      <Failure
        error={repos.error || specific.error}
        retry={() => {
          void repos.refetch()
          if (requested) void specific.refetch()
        }}
      />
    )
  const options = repo && !ready.some((r) => r._id === repo._id) ? [repo, ...ready] : ready
  return (
    <>
      <div className="workspace-select">
        <Boxes size={15} />
        <label>
          Repository{' '}
          <select value={repo?._id ?? ''} onChange={(e) => setParams({ repo: e.target.value })}>
            {options.map((r) => (
              <option key={r._id} value={r._id}>
                {r.slug}
              </option>
            ))}
          </select>
        </label>
        {repo?.provider === 'demo' && <span className="sample">Demo fixture</span>}
        {repos.data && <Pager {...repos.data} setPage={setPage} />}
      </div>
      {!repo || repo.status !== 'ready' ? (
        <NeedRepo />
      ) : snaps.isPending ? (
        <Pending />
      ) : snaps.error ? (
        <Failure error={snaps.error} retry={snaps.refetch} />
      ) : (
        children(repo, snaps.data)
      )}
    </>
  )
}
