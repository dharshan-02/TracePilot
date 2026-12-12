import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BookOpen,
  Braces,
  ChevronRight,
  Download,
  ArrowLeftRight,
  FileDiff,
  FlaskConical,
  GitCompareArrows,
  GitFork,
  History,
  Network,
  ShieldCheck,
} from 'lucide-react'
import { api, useAction, useRead } from '../lib/api'
import type { SavedReport, Snapshot, Graph, Visit } from '../lib/types'
import { Badge, date, Empty, Failure, Head, PanelTitle, Pending, RevPair } from '../components/ui'
import { WorkspaceSelect } from '../components/WorkspaceSelect'
import { GraphPanel, Inspector } from './Graph'
export function Analysis() {
  return (
    <>
      <Head
        title="Change analysis"
        description="Compare two indexed revisions and trace the potential impact."
      />
      <WorkspaceSelect>
        {(r, s) => <CompareForm key={r._id} snaps={s} repo={r._id} />}
      </WorkspaceSelect>
    </>
  )
}
function CompareForm({ snaps, repo }: { snaps: Snapshot[]; repo: string }) {
  const [a, setA] = useState(snaps[0]._id),
    [b, setB] = useState(snaps[1]._id),
    nav = useNavigate()
  const action = useAction(
    () =>
      api<SavedReport>('/repositories/' + repo + '/analyses', 'POST', {
        baselineSnapshotId: a,
        targetSnapshotId: b,
      }),
    (r) => nav('/reports/' + r._id),
  )
  return (
    <section className="panel comparison">
      <PanelTitle
        icon={<GitCompareArrows />}
        title="Revision comparison"
        aside={
          <button
            className="compact"
            disabled={action.isPending || a === b}
            onClick={() => {
              setA(b)
              setB(a)
            }}
          >
            <ArrowLeftRight size={14} />
            Swap revisions
          </button>
        }
      />
      <div className="panel-content">
        <div className="compare-controls">
          {(
            [
              [a, setA, 'Baseline'],
              [b, setB, 'Target'],
            ] as const
          ).map(([value, set, label]) => {
            const rev = snaps.find((s) => s._id === value)!
            return (
              <label key={label}>
                {label} revision
                <select
                  disabled={action.isPending}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                >
                  {snaps.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.ref}
                    </option>
                  ))}
                </select>
                <small>
                  {rev.revision} · {rev.fileCount} files · {rev.edgeCount} edges
                </small>
              </label>
            )
          })}
        </div>
        <p className="save-note">
          <History size={15} /> The impact graph, review score and test suggestions will be saved to
          history.
        </p>
        <Failure error={action.error} />
        {a === b && <p role="status">Choose two different revisions.</p>}
        <button
          className="primary"
          disabled={a === b || action.isPending}
          onClick={() => action.mutate(undefined)}
        >
          <Activity size={16} />
          {action.isPending ? 'Analyzing…' : 'Run analysis'}
        </button>
      </div>
    </section>
  )
}
function Risk({ r }: { r: SavedReport }) {
  const risk = r.result.risk
  return (
    <section className="panel">
      <PanelTitle icon={<ShieldCheck />} title="Review priority" />
      <div className="panel-content">
        <div className="risk-score">
          {risk.score !== null && (
            <svg width="46" height="46" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="18" fill="none" stroke="#303746" strokeWidth="4" />
              <circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke={risk.score >= 60 ? '#ffad82' : 'var(--accent)'}
                strokeWidth="4"
                strokeLinecap="round"
                transform="rotate(-90 22 22)"
                pathLength="100"
                strokeDasharray={risk.score + ' 100'}
              />
            </svg>
          )}
          <strong>{risk.score ?? '—'}</strong>
          <small>/ 100</small>
          <Badge tone={risk.band.toLowerCase()}>{risk.band}</Badge>
        </div>
        {risk.factors.map((f) => (
          <div className="factor" key={f.label}>
            <div>
              <strong>{f.label}</strong>
              <span>
                {Number(f.contribution.toFixed(2))} / {f.weight}
              </span>
            </div>
            <div className="track">
              <i style={{ width: f.value + '%' }} />
            </div>
            <small>
              {f.detail} · {Number(f.value.toFixed(2))}%
            </small>
          </div>
        ))}
        <p className="hint">
          {r.result.riskVersion} · Review priority only. This score does not predict the probability
          of failure.
        </p>
      </div>
    </section>
  )
}
function Diff({ id, path }: { id: string; path: string }) {
  const q = useRead<{ parts: { kind: string; text: string; count: number }[] }>(
    '/analyses/' + id + '/diff?path=' + encodeURIComponent(path),
  )
  return q.isPending ? (
    <Pending />
  ) : q.error ? (
    <Failure error={q.error} retry={q.refetch} />
  ) : (
    <div className="diff" aria-label="Line diff">
      {q.data.parts.map((part, i) => (
        <pre key={i} className={part.kind}>
          {part.text
            .replace(/\n$/, '')
            .split('\n')
            .map((l) => (part.kind === 'added' ? '+ ' : part.kind === 'removed' ? '- ' : '  ') + l)
            .join('\n')}
        </pre>
      ))}
    </div>
  )
}
function chain(path: string, impact: Visit[]) {
  const map = new Map(impact.map((v) => [v.path, v.next])),
    out = [path]
  while (map.has(path) && out.length <= impact.length) {
    path = map.get(path)!
    out.push(path)
  }
  return out
}
function PathDetail({ r, path, graph }: { r: SavedReport; path: string; graph?: Graph }) {
  const v = r.result.impact.find((v) => v.path === path),
    parts = chain(path, r.result.impact)
  return (
    <div className="path-detail">
      <GitFork size={17} />
      <div>
        <strong>
          {v
            ? 'Distance ' + v.distance + ' to changed file'
            : r.result.changes.some((c) => c.path === path)
              ? 'Changed file'
              : 'Outside computed impact'}
        </strong>
        <div>
          {parts.map((p, i) => (
            <span key={p}>
              {i > 0 && (
                <>
                  <ChevronRight size={13} />
                  <small className="edge-side">
                    {graph?.edges.find((e) => e.from === parts[i - 1] && e.to === p)?.presence}
                  </small>
                </>
              )}
              <code>{p}</code>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
export function ReportPage() {
  const { id } = useParams(),
    q = useRead<SavedReport>('/analyses/' + id)
  if (q.isPending) return <Pending />
  if (q.error) return <Failure error={q.error} retry={q.refetch} />
  return <Report key={id} r={q.data} />
}
function ExportReport({ report }: { report: SavedReport }) {
  const [format, setFormat] = useState('pdf')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  async function save() {
    setError(null)
    setPending(true)
    try {
      let file: Blob
      if (format === 'json')
        file = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
      else {
        const response = await fetch('/api/v1/analyses/' + report._id + '/export/' + format, {
          signal: AbortSignal.timeout(90000),
        })
        if (response.status === 401) window.dispatchEvent(new Event('tracepilot:expired'))
        if (
          !response.ok ||
          !response.headers
            .get('content-type')
            ?.includes(format === 'pdf' ? 'application/pdf' : 'text/markdown')
        ) {
          const fault = await response.json().catch(() => null)
          throw new Error(fault?.error?.message || 'Report could not be downloaded. Please retry.')
        }
        file = await response.blob()
      }
      const anchor = document.createElement('a')
      anchor.href = URL.createObjectURL(file)
      anchor.download = 'tracepilot-' + report._id + '.' + format
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
    } catch (e) {
      setError(e as Error)
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="report-export">
      <div>
        <select
          aria-label="Export format"
          value={format}
          disabled={pending}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="pdf">PDF</option>
          <option value="md">Markdown</option>
          <option value="json">JSON</option>
        </select>
        <button disabled={pending} onClick={() => void save()}>
          <Download size={15} />
          {pending ? 'Exporting…' : 'Download'}
        </button>
      </div>
      <Failure error={error} />
    </div>
  )
}

function Report({ r }: { r: SavedReport }) {
  const { result } = r,
    g = useRead<Graph>('/analyses/' + r._id + '/graph')
  const [selected, select] = useState(result.changes[0]?.path ?? ''),
    [tab, setTab] = useState('Changes'),
    [diff, setDiff] = useState(result.changes[0]?.path ?? ''),
    [inspect, setInspect] = useState(false),
    [side, setSide] = useState('Target')
  const file = g.data?.nodes.find((n) => n.path === selected),
    actualSide =
      file?.presence === 'baseline' ? 'Baseline' : file?.presence === 'target' ? 'Target' : side
  const tiles = [
    ['Changed files', result.metrics.changed, FileDiff, 'blue'],
    ['Direct dependents', result.metrics.direct, GitFork, 'amber'],
    ['Indirect dependents', result.metrics.indirect, Network, 'violet'],
    ['Existing tests', result.metrics.tests, FlaskConical, 'teal'],
  ] as const
  return (
    <>
      <Head
        title={r.title}
        description={r.repository + ' · Saved ' + date(r.createdAt)}
        actions={
          <>
            <ExportReport report={r} />
            <Link className="btn primary" to={'/analysis?repo=' + r.repositoryId}>
              <GitCompareArrows size={15} />
              New comparison
            </Link>
          </>
        }
      />
      <div className="report-meta">
        <RevPair base={r.baseRef} target={r.targetRef} />
        <code className="revision-id">
          {r.baseRevision?.slice(0, 12)} → {r.targetRevision?.slice(0, 12)}
        </code>
        <Badge tone="teal">Saved report</Badge>
        {r.repository.includes('#') && (
          <a
            className="textlink"
            href={'https://github.com/' + r.repository.replace('#', '/pull/')}
            target="_blank"
            rel="noreferrer"
          >
            View pull request ↗
          </a>
        )}
      </div>
      {result.warnings.map((w) => (
        <div className="warning" key={w}>
          {w}
        </div>
      ))}
      <div className="metrics">
        {tiles.map(([name, value, Icon, tone]) => (
          <div key={name} className="metric">
            <div>
              <span className={'tile-icon ' + tone}>
                <Icon size={17} />
              </span>
              <span>{name}</span>
            </div>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {result.changes.length > 0 && (
        <div className="review-brief">
          <Activity size={16} />
          <span>
            <code>{result.changes[0].path}</code>
            {result.changes.length > 1
              ? ' and ' +
                (result.changes.length - 1) +
                (result.changes.length === 2 ? ' more file changed. ' : ' more files changed. ')
              : ' was ' + result.changes[0].type + '. '}
            {result.metrics.direct + result.metrics.indirect === 0
              ? 'No production dependents were found in the indexed graph. '
              : 'Review the production files connected to this change. '}
            {result.tests[0] && (
              <>
                Suggested test: <code>{result.tests[0].path}</code> (
                {result.tests[0].reason.toLowerCase()}).
              </>
            )}
          </span>
        </div>
      )}
      <div className="analysis-layout">
        <div>
          {g.isPending ? (
            <Pending />
          ) : g.error ? (
            <Failure error={g.error} retry={g.refetch} />
          ) : (
            <GraphPanel
              graph={g.data}
              report={r}
              selected={selected || g.data.nodes[0]?.path}
              onSelect={select}
            />
          )}
          {selected && (
            <>
              <PathDetail r={r} path={selected} graph={g.data} />
              <button className="compact" onClick={() => setInspect(!inspect)}>
                <Braces size={13} />
                {inspect ? 'Hide' : 'Inspect'} import evidence
              </button>
              {inspect && (
                <>
                  <label className="toolbar">
                    Evidence revision
                    <select
                      value={actualSide}
                      onChange={(e) => setSide(e.target.value)}
                      disabled={file?.presence !== 'both'}
                    >
                      <option>Baseline</option>
                      <option>Target</option>
                    </select>
                  </label>
                  <Inspector
                    path={selected}
                    snapshot={actualSide === 'Baseline' ? r.baselineSnapshotId : r.targetSnapshotId}
                    onSelect={select}
                  />
                </>
              )}
            </>
          )}
        </div>
        <Risk r={r} />
      </div>
      <section className="panel spaced">
        <div className="tabs" aria-label="Report sections">
          {['Changes', 'Impact paths', 'Recommended tests', 'Limitations'].map((t) => (
            <button
              aria-pressed={tab === t}
              className={tab === t ? 'active' : ''}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="panel-content">
          {tab === 'Changes' &&
            (result.changes.length ? (
              <>
                <label className="diff-select">
                  <FileDiff size={16} />
                  Changed file
                  <select
                    value={diff}
                    onChange={(e) => {
                      setDiff(e.target.value)
                      select(e.target.value)
                    }}
                  >
                    {result.changes.map((c) => (
                      <option key={c.path} value={c.path}>
                        {c.path} · {c.type} (+{c.added} −{c.removed})
                      </option>
                    ))}
                  </select>
                </label>
                <Diff id={r._id} path={diff} />
              </>
            ) : (
              <Empty title="No source changes">The indexed file contents match.</Empty>
            ))}
          {tab === 'Impact paths' &&
            (result.impact.length ? (
              result.impact.map((v) => (
                <div className="evidence-row" key={v.path}>
                  <button className="path-btn" onClick={() => select(v.path)}>
                    {v.path}
                  </button>
                  <Badge tone={v.distance === 1 ? 'amber' : 'violet'}>
                    {v.isTest ? 'Test' : 'Production'} · distance {v.distance}
                  </Badge>
                  <small>{chain(v.path, result.impact).join(' → ')}</small>
                </div>
              ))
            ) : (
              <Empty title="No dependent files">
                No unchanged indexed files depend on the change.
              </Empty>
            ))}
          {tab === 'Recommended tests' && (
            <>
              <p className="hint">
                Candidates are existing target files. TracePilot does not execute them.
              </p>
              {result.tests.length ? (
                result.tests.map((t) => (
                  <div className="evidence-row" key={t.path}>
                    <button className="path-btn" onClick={() => select(t.path)}>
                      <FlaskConical size={14} />
                      {t.path}
                    </button>
                    <Badge tone="teal">{t.reason}</Badge>
                    <small>
                      {t.related}
                      {t.distance !== null
                        ? ' · distance ' + t.distance
                        : ' · weak naming evidence'}
                    </small>
                  </div>
                ))
              ) : (
                <Empty title="No linked tests">
                  No target test matched graph or filename evidence.
                </Empty>
              )}
            </>
          )}
          {tab === 'Limitations' && (
            <>
              <h3>
                <BookOpen size={16} /> Analysis scope
              </h3>
              <p>
                File-level static imports across supported JavaScript and TypeScript sources.
                Baseline and target edges form a conservative union. A shortest path can combine
                revisions. Equal-length paths use a stable representative.
              </p>
              <p>
                Renames appear as a deletion and an addition. Dynamic values, bundler aliases and
                runtime calls are outside the graph. Potential impact and test suggestions do not
                establish coverage or predict failure.
              </p>
              {result.aliases?.baseline != null && (
                <p>
                  TypeScript paths and baseUrl resolved {result.aliases.baseline} references in the
                  baseline and {result.aliases.target} in the target.
                </p>
              )}
              <code>
                {result.engineVersion} · {result.riskVersion}
              </code>
            </>
          )}
        </div>
      </section>
      <Link className="textlink spaced" to="/history">
        <History size={14} />
        Analysis history <ArrowRight size={14} />
      </Link>
    </>
  )
}
