import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Box, Boxes, GitBranch, Layers, Network } from 'lucide-react'
import { useRead } from '../lib/api'
import type { Repository, Page, Snapshot } from '../lib/types'
import {
  Badge,
  Empty,
  Failure,
  Head,
  Pager,
  PanelTitle,
  Pending,
  SearchBox,
} from '../components/ui'
import { DeleteButton, ImportButton, LoadDemo } from '../components/actions'
export function Repositories() {
  const [search, setSearch] = useState(''),
    [page, setPage] = useState(1)
  const q = useRead<Page<Repository>>(
    '/repositories?page=' + page + '&q=' + encodeURIComponent(search),
  )
  return (
    <>
      <Head
        title="Repositories"
        description="Manage source snapshots and inspect indexing coverage."
        actions={
          <>
            <LoadDemo />
            <ImportButton primary />
          </>
        }
      />
      <section className="panel">
        <PanelTitle
          icon={<Boxes />}
          title="Repository library"
          aside={
            <SearchBox
              label="Search repositories"
              value={search}
              onChange={(s) => {
                setSearch(s)
                setPage(1)
              }}
            />
          }
        />
        {q.isPending ? (
          <Pending />
        ) : q.error ? (
          <Failure error={q.error} retry={q.refetch} />
        ) : q.data.items.length ? (
          <>
            {q.data.items.map((r) => (
              <Link className="report-row" key={r._id} to={'/repositories/' + r._id}>
                <span className="repo-icon">
                  <Box size={20} />
                </span>
                <div className="grow">
                  <strong>{r.slug}</strong>
                  <small>
                    {r.provider === 'demo' ? 'Demo fixture' : 'Public GitHub'} · {r.revisionCount}{' '}
                    revisions · {r.sourceCount} latest files · {r.warningCount} warnings
                  </small>
                </div>
                <Badge tone={r.status === 'ready' ? 'teal' : 'amber'}>{r.status}</Badge>
                <ArrowRight size={16} />
              </Link>
            ))}
            <Pager {...q.data} setPage={setPage} />
          </>
        ) : (
          <Empty title={search ? 'No matching repositories' : 'Your library is empty'}>
            <p>
              {search
                ? 'Try another name.'
                : 'Load the original checkout demo or import a public repository.'}
            </p>
          </Empty>
        )}
      </section>
    </>
  )
}
export function RepositoryDetail() {
  const { id } = useParams(),
    nav = useNavigate(),
    r = useRead<Repository>('/repositories/' + id),
    s = useRead<Snapshot[]>('/repositories/' + id + '/snapshots', r.data?.status === 'ready')
  if (r.isPending) return <Pending />
  if (r.error) return <Failure error={r.error} retry={r.refetch} />
  const repo = r.data
  return (
    <>
      <Head
        title={repo.name}
        description={
          repo.slug +
          ' · ' +
          (repo.provider === 'demo' ? 'Original checkout demo' : 'Public GitHub repository')
        }
        actions={
          <DeleteButton
            label="Delete repository"
            detail="This removes the repository, its source snapshots, dependency edges and saved analyses."
            path={'/repositories/' + id}
            done={() => nav('/repositories')}
          />
        }
      />
      <section className="panel">
        <PanelTitle
          icon={<Layers />}
          title="Indexed revisions"
          aside={<Badge>{repo.status}</Badge>}
        />
        {repo.status !== 'ready' ? (
          <div className="panel-content">
            <p>
              Index status is {repo.status}. Retry with the same repository and valid refs, or
              delete this entry.
            </p>
            {repo.provider === 'demo' ? <LoadDemo /> : <ImportButton />}
          </div>
        ) : s.isPending ? (
          <Pending />
        ) : s.error ? (
          <Failure error={s.error} retry={s.refetch} />
        ) : (
          s.data.map((snap) => (
            <div className="report-row" key={snap._id}>
              <GitBranch size={17} />
              <div className="grow">
                <strong>{snap.ref}</strong>
                <code>{snap.revision}</code>
                <small>
                  {snap.fileCount} files · {snap.edgeCount} edges · {snap.skipped} excluded ·{' '}
                  {snap.aliasCount ?? '—'} aliases resolved · {snap.unresolved} unresolved ·{' '}
                  {snap.parseErrors} files with syntax errors
                </small>
                {snap.configWarnings?.map((w) => (
                  <small key={w}>{w}</small>
                ))}
              </div>
              <Link className="textlink" to={'/explorer?repo=' + id + '&rev=' + snap._id}>
                <Network size={14} />
                Explore
              </Link>
            </div>
          ))
        )}
      </section>
      {repo.status === 'ready' && (
        <Link className="btn primary spaced" to={'/analysis?repo=' + id}>
          Compare revisions <ArrowRight size={14} />
        </Link>
      )}
    </>
  )
}
