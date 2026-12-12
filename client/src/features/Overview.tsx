import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Braces,
  CircleDot,
  FileStack,
  GitCompareArrows,
  History,
  Network,
  ScanLine,
  ShieldCheck,
} from 'lucide-react'
import { useRead } from '../lib/api'
import type { Dashboard, HistoryRow } from '../lib/types'
import { Badge, date, Empty, Failure, Head, PanelTitle, Pending, RevPair } from '../components/ui'
import { ImportButton, LoadDemo } from '../components/actions'
import { TraceScene } from '../components/TraceScene'
export function HistoryItems({ items }: { items: HistoryRow[] }) {
  return (
    <div>
      {items.map((r) => (
        <Link className="report-row" key={r._id} to={'/reports/' + r._id}>
          <span className="tile-icon violet">
            <GitCompareArrows size={18} />
          </span>
          <span className="grow">
            <strong>{r.title}</strong>
            <small>
              {r.repository} · {date(r.createdAt)}
            </small>
          </span>
          <Badge tone={r.result.risk.band.toLowerCase()}>{r.result.risk.band}</Badge>
          <ArrowUpRight size={15} />
        </Link>
      ))}
    </div>
  )
}
export function Overview() {
  const q = useRead<Dashboard>('/dashboard')
  if (q.isPending) return <Pending />
  if (q.error) return <Failure error={q.error} retry={q.refetch} />
  const d = q.data,
    latest = d.recent[0]
  const metrics = [
    { label: 'Repositories', value: d.repositories, icon: Boxes, tone: 'violet' },
    { label: 'Indexed files', value: d.files, icon: Braces, tone: 'blue' },
    { label: 'Saved analyses', value: d.reports, icon: GitCompareArrows, tone: 'teal' },
    { label: 'High priority', value: d.high, icon: ShieldCheck, tone: 'amber' },
  ]
  return (
    <>
      <Head
        title="Workspace overview"
        description="Your repositories, dependency maps, and recent change reviews."
        actions={<ImportButton />}
      />
      <section className="hero">
        <div className="hero-copy">
          <span className="kicker">
            <span className="pulse-dot" /> Change intelligence
          </span>
          <h2>
            Understand the impact
            <br />
            before you ship.
          </h2>
          <p>Trace a code change through imports, affected files, and existing tests.</p>
          <div className="actions">
            {d.repositories ? (
              <Link className="btn primary" to="/analysis">
                <GitCompareArrows size={15} />
                Analyze revisions
                <ArrowRight size={14} />
              </Link>
            ) : (
              <LoadDemo primary />
            )}
          </div>
        </div>
        <TraceScene />
      </section>
      {(d.repositories > 0 || d.reports > 0) && (
        <section className="metrics">
          {metrics.map((m) => (
            <div className="metric" key={m.label}>
              <div>
                <span className={'tile-icon ' + m.tone}>
                  <m.icon size={17} />
                </span>
                <span>{m.label}</span>
              </div>
              <strong>{m.value}</strong>
            </div>
          ))}
        </section>
      )}
      <div className="overview-grid">
        <section className="panel">
          <PanelTitle
            icon={<History />}
            title="Recent analyses"
            aside={
              <Link className="textlink" to="/history">
                View history <ArrowRight size={13} />
              </Link>
            }
          />
          {d.recent.length ? (
            <HistoryItems items={d.recent} />
          ) : (
            <Empty title="No analyses yet">
              <p>Compare two indexed revisions to save your first impact report.</p>
            </Empty>
          )}
        </section>
        <section className="panel">
          <PanelTitle
            icon={latest ? <Activity /> : <ScanLine />}
            title={latest ? 'Latest comparison' : 'Start a review'}
          />
          {latest ? (
            <div className="panel-content">
              <span className="kicker">{latest.repository}</span>
              <h3>{latest.title}</h3>
              <RevPair base={latest.baseRef} target={latest.targetRef} />
              <p>
                {latest.result.metrics.changed} changed · {latest.result.metrics.direct} direct ·{' '}
                {latest.result.metrics.indirect} indirect
              </p>
              <Link className="textlink" to={'/reports/' + latest._id}>
                Inspect report <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="steps">
              {(
                [
                  [FileStack, 'Index the repository', 'Choose two source revisions.'],
                  [Network, 'Explore imports', 'Inspect files and their dependencies.'],
                  [CircleDot, 'Review the change', 'Follow impact paths and test evidence.'],
                ] as const
              ).map(([Icon, title, body]) => {
                return (
                  <div key={title}>
                    <Icon size={17} />
                    <span>
                      <strong>{title}</strong>
                      <small>{body}</small>
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
