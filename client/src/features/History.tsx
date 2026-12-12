import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, History as Clock } from 'lucide-react'
import { useRead } from '../lib/api'
import type { HistoryRow, Page } from '../lib/types'
import {
  Badge,
  date,
  Empty,
  Failure,
  Head,
  Pager,
  PanelTitle,
  Pending,
  RevPair,
  SearchBox,
} from '../components/ui'
import { DeleteButton } from '../components/actions'
export function History() {
  const [q, setQ] = useState(''),
    [page, setPage] = useState(1),
    [order, setOrder] = useState('newest')
  const history = useRead<Page<HistoryRow>>(
    '/analyses?limit=15&page=' + page + '&q=' + encodeURIComponent(q) + '&order=' + order,
  )
  return (
    <>
      <Head
        title="Analysis history"
        description="Reopen saved comparisons and their original evidence."
      />
      <section className="panel">
        <PanelTitle
          icon={<Clock />}
          title="Saved reports"
          aside={
            <SearchBox
              label="Search reports"
              value={q}
              onChange={(v) => {
                setQ(v)
                setPage(1)
              }}
            />
          }
        />
        <div className="graph-tools">
          <span>{history.data?.total ?? '…'} reports</span>
          <select
            aria-label="History order"
            value={order}
            onChange={(e) => {
              setOrder(e.target.value)
              setPage(1)
            }}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        {history.isPending ? (
          <Pending />
        ) : history.error ? (
          <Failure error={history.error} retry={history.refetch} />
        ) : history.data.items.length ? (
          <>
            {history.data.items.map((r) => (
              <div className="report-row" key={r._id}>
                <div className="grow">
                  <Link className="report-link" to={'/reports/' + r._id}>
                    {r.title}
                    <ArrowUpRight size={15} />
                  </Link>
                  <small>
                    {r.repository} · {date(r.createdAt)} · {r.result.metrics.changed} changed
                  </small>
                  <RevPair base={r.baseRef} target={r.targetRef} />
                </div>
                <Badge tone={r.result.risk.band.toLowerCase()}>
                  {r.result.risk.score ?? '—'} · {r.result.risk.band}
                </Badge>
                <DeleteButton
                  label="Delete report"
                  path={'/analyses/' + r._id}
                  detail={
                    'Delete “' + r.title + '” from saved history? Source revisions stay available.'
                  }
                  done={() => setPage(1)}
                />
              </div>
            ))}
            <Pager {...history.data} setPage={setPage} />
          </>
        ) : (
          <Empty title={q ? 'No matching reports' : 'No saved reports'}>
            <p>
              {q
                ? 'Try a different title or repository.'
                : 'Run a revision comparison to create your first report.'}
            </p>
            <Link className="btn" to="/analysis">
              Compare revisions
            </Link>
          </Empty>
        )}
      </section>
    </>
  )
}
