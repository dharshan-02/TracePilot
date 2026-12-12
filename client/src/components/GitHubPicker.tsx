import { useState } from 'react'
import { ChevronLeft, ChevronRight, GitBranch, GitPullRequest, GitFork, Search } from 'lucide-react'
import { useRead } from '../lib/api'
import type { Access } from './Access'
import { Failure } from './ui'

type Result<T> = { items: T[]; more: boolean }
type Repo = { slug: string; description?: string; language?: string }
type Pull = { number: number; title: string; from: string; to: string }
type Refs = Result<string> & { defaultBranch: string }

function Pages({ page, more, move }: { page: number; more: boolean; move: (n: number) => void }) {
  if (page === 1 && !more) return null
  return (
    <div className="browse-pages">
      <button type="button" disabled={page === 1} onClick={() => move(page - 1)}>
        <ChevronLeft size={14} />
        Previous
      </button>
      Page {page}
      <button type="button" disabled={!more} onClick={() => move(page + 1)}>
        Next
        <ChevronRight size={14} />
      </button>
    </div>
  )
}

export function RepositoryPicker({ select }: { select: (repo: string) => void }) {
  const login = useRead<Access>('/auth/me').data?.user?.githubLogin
  const [mode, setMode] = useState(login ? 'owner' : 'search')
  const [text, setText] = useState(login ?? '')
  const [query, setQuery] = useState(login ?? '')
  const [page, setPage] = useState(1)
  const results = useRead<Result<Repo>>(
    '/github/repositories?mode=' + mode + '&page=' + page + '&q=' + encodeURIComponent(query),
    !!query,
  )
  function search() {
    setQuery(text.trim())
    setPage(1)
  }
  return (
    <div className="picker">
      <div className="picker-search">
        <select
          aria-label="Search by"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value)
            setText('')
            setQuery('')
            setPage(1)
          }}
        >
          <option value="search">Name</option>
          <option value="owner">Owner</option>
        </select>
        <input
          aria-label="Repository search"
          autoFocus
          maxLength={100}
          placeholder={mode === 'owner' ? 'User or organization' : 'Repository name'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              search()
            }
          }}
        />
        <button
          type="button"
          aria-label="Search public repositories"
          disabled={!text.trim()}
          onClick={search}
        >
          <Search size={16} />
        </button>
      </div>
      {login && (
        <button
          className="picker-link"
          type="button"
          onClick={() => {
            setMode('owner')
            setText(login)
            setQuery(login)
            setPage(1)
          }}
        >
          My public repositories
        </button>
      )}
      {!query ? (
        <p>Search public projects by name or GitHub owner.</p>
      ) : results.isPending ? (
        <p role="status">Searching GitHub…</p>
      ) : results.error ? (
        <Failure error={results.error} retry={results.refetch} />
      ) : (
        <>
          {results.data.items.length === 0 && <p>No public projects found. Try another search.</p>}
          <div className="browse-list">
            {results.data.items.map((repo) => (
              <button type="button" key={repo.slug} onClick={() => select(repo.slug)}>
                <GitFork size={16} />
                <span>
                  <strong>{repo.slug}</strong>
                  <small>{repo.description || repo.language}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
          <Pages page={page} more={results.data.more} move={setPage} />
        </>
      )}
    </div>
  )
}

export function PullPicker({ repo, select }: { repo: string; select: (url: string) => void }) {
  const [state, setState] = useState('open')
  const [page, setPage] = useState(1)
  const q = useRead<Result<Pull>>(
    '/github/options?kind=pulls&state=' +
      state +
      '&page=' +
      page +
      '&repository=' +
      encodeURIComponent(repo),
  )
  return (
    <div className="picker">
      <div className="picker-title">
        <strong>{repo}</strong>
        <select
          aria-label="Pull request status"
          value={state}
          onChange={(e) => {
            setState(e.target.value)
            setPage(1)
          }}
        >
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </div>
      {q.isPending ? (
        <p role="status">Loading pull requests…</p>
      ) : q.error ? (
        <Failure error={q.error} retry={q.refetch} />
      ) : (
        <>
          {!q.data.items.length && <p>No available {state} pull requests on this page.</p>}
          <div className="browse-list">
            {q.data.items.map((pr) => (
              <button
                type="button"
                key={pr.number}
                onClick={() => select('https://github.com/' + repo + '/pull/' + pr.number)}
              >
                <GitPullRequest size={16} />
                <span>
                  <strong>
                    #{pr.number} · {pr.title}
                  </strong>
                  <small>
                    {pr.from} → {pr.to}
                  </small>
                </span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
          <Pages page={page} more={q.data.more} move={setPage} />
        </>
      )}
    </div>
  )
}

export function BranchPicker({
  repo,
  base,
  target,
  onBase,
  onTarget,
}: {
  repo: string
  base: string
  target: string
  onBase: (s: string) => void
  onTarget: (s: string) => void
}) {
  const [page, setPage] = useState(1)
  const q = useRead<Refs>(
    '/github/options?kind=branches&page=' + page + '&repository=' + encodeURIComponent(repo),
  )
  if (q.isPending) return <p role="status">Loading branches…</p>
  if (q.error) return <Failure error={q.error} retry={q.refetch} />
  const { items, defaultBranch, more } = q.data
  return (
    <div className="picker">
      <div className="picker-title">
        <GitBranch size={15} />
        <strong>Branches</strong>
        <small>Default · {defaultBranch}</small>
      </div>
      <div className="form-pair">
        {(
          [
            ['Baseline', base, onBase],
            ['Target', target, onTarget],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label}>
            {label} branch
            <select value={value} onChange={(e) => set(e.target.value)}>
              <option value="">Choose branch</option>
              {[...new Set([...items, ...(value ? [value] : [])])].map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {items.length === 1 && !more && page === 1 && (
        <small>Only one branch. Use a tag or commit below for the other revision.</small>
      )}
      <Pages page={page} more={more} move={setPage} />
    </div>
  )
}
