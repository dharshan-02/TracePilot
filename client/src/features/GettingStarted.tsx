import { useState, useContext } from 'react'
import { GuestContext } from '../components/Access'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Compass,
  GitCompareArrows,
  FlaskConical,
  GitPullRequest,
  Github,
  Network,
  BookOpenCheck,
} from 'lucide-react'
import { api, useAction } from '../lib/api'
import type { Repository, Snapshot, SavedReport } from '../lib/types'
import { Modal, Failure, RevPair, Badge } from '../components/ui'
import { ImportButton, LoadDemo } from '../components/actions'
import { TraceScene } from '../components/TraceScene'
import './getting-started.css'

function Tour({ close }: { close: () => void }) {
  const navigate = useNavigate()
  const [sample, setSample] = useState<{ id: string; snaps: Snapshot[] }>()
  const [report, setReport] = useState<SavedReport>()
  const [choice, setChoice] = useState(1)
  const load = useAction(async () => {
    const repo = await api<Repository>('/repositories/demo', 'POST', {})
    const snaps = await api<Snapshot[]>('/repositories/' + repo._id + '/snapshots')
    return { id: repo._id, snaps }
  }, setSample)
  const run = useAction(async () => {
    if (!sample) throw new Error('Load the sample first.')
    return api<SavedReport>('/repositories/' + sample.id + '/analyses', 'POST', {
      baselineSnapshotId: sample.snaps[0]._id,
      targetSnapshotId: sample.snaps[choice]._id,
    })
  }, setReport)
  const busy = load.isPending || run.isPending
  const step = report ? 3 : sample ? 2 : 1
  return (
    <Modal
      title="Guided review"
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="tour-progress" aria-label={'Step ' + step + ' of 3'}>
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= step ? 'done' : ''} />
        ))}
      </div>
      <div className="tour-body" aria-live="polite">
        <span className="kicker">Step {step} of 3</span>
        {!sample ? (
          <>
            <h3>Explore the checkout service</h3>
            <p>
              Load three small TypeScript revisions. You’ll choose a change and see which files
              import it, directly or through another module.
            </p>
            <p>
              TracePilot reads the code without running it. This walkthrough saves a report in your
              workspace.
            </p>
            <button className="primary" disabled={busy} onClick={() => load.mutate(undefined)}>
              <Network size={16} />
              {busy ? 'Indexing…' : 'Load sample project'}
            </button>
          </>
        ) : !report ? (
          <>
            <h3>Choose a change</h3>
            <p>
              The baseline contains {sample.snaps[0].fileCount} files. Compare it with a revision
              below.
            </p>
            {sample.snaps.slice(1).map((s, i) => (
              <button
                key={s._id}
                disabled={busy}
                className="tour-choice"
                aria-pressed={choice === i + 1}
                onClick={() => setChoice(i + 1)}
              >
                <GitCompareArrows size={16} />
                {s.ref}
              </button>
            ))}
            <p>
              TracePilot follows imports backwards to find dependent files, then ranks tests that
              could cover the change.
            </p>
            <button className="primary" disabled={busy} onClick={() => run.mutate(undefined)}>
              {busy ? 'Analyzing…' : 'Compare and save'}
              <ArrowRight size={15} />
            </button>
          </>
        ) : (
          <>
            <h3>Read your first impact report</h3>
            <RevPair base={report.baseRef} target={report.targetRef} />
            <p>
              {report.result.metrics.changed} changed · {report.result.metrics.direct} direct ·{' '}
              {report.result.metrics.indirect} indirect · {report.result.metrics.tests} suggested
              tests
            </p>
            <Badge tone={report.result.risk.band.toLowerCase()}>
              {report.result.risk.band} priority
            </Badge>
            <p>
              Select an affected file to follow its path. Check the score breakdown and recommended
              tests, then download the report or reopen it from History.
            </p>
            <button
              className="primary"
              onClick={() => {
                close()
                navigate('/reports/' + report._id)
              }}
            >
              Open saved report
              <ArrowRight size={15} />
            </button>
          </>
        )}
        <Failure error={load.error ?? run.error} />
      </div>
    </Modal>
  )
}

export function GettingStarted() {
  const [guide, setGuide] = useState(false)
  const guest = useContext(GuestContext)
  return (
    <>
      <section className="launchpad">
        <div className="launch-intro">
          <div>
            <span className="kicker">
              <Compass size={14} /> Quick start
            </span>
            <h2>What would you like to review?</h2>
          </div>
          <button onClick={() => setGuide(true)}>
            <BookOpenCheck size={16} />
            Start guided review
          </button>
        </div>
        <div className="launch-grid">
          <article className="launch-card sample-card">
            <TraceScene />
            <span className="launch-icon">
              <FlaskConical />
            </span>
            <h3>Sample project</h3>
            <p>Explore a checkout service with three ready-to-compare revisions.</p>
            <LoadDemo />
          </article>
          <article className="launch-card repo-card">
            <span className="launch-icon">
              <Github />
            </span>
            <h3>GitHub repository</h3>
            <p>
              {guest
                ? 'Sign in to find a public project and compare branches, tags or commits.'
                : 'Find a public project and compare branches, tags or commits.'}
            </p>
            <ImportButton mode="refs" primary />
          </article>
          <article className="launch-card pull-card">
            <span className="launch-icon">
              <GitPullRequest />
            </span>
            <h3>Pull request</h3>
            <p>
              {guest
                ? 'Sign in to browse open and closed PRs or analyze a link.'
                : 'Pick an open or closed PR, or paste a link to see its impact.'}
            </p>
            <ImportButton mode="pull" />
          </article>
        </div>
      </section>
      {guide && <Tour close={() => setGuide(false)} />}
    </>
  )
}
