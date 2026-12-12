import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Braces, FileCode, GitBranch, ListTree } from 'lucide-react'
import { useRead } from '../lib/api'
import type { Graph, Snapshot } from '../lib/types'
import { Failure, Head, PanelTitle, Pending, SearchBox } from '../components/ui'
import { WorkspaceSelect } from '../components/WorkspaceSelect'
import { GraphPanel, Inspector } from './Graph'
export function Explorer() {
  return (
    <>
      <Head
        title="Dependency explorer"
        description="Follow a module’s imports and inspect the source behind each edge."
      />
      <WorkspaceSelect>
        {(r, s) => <RevisionExplorer key={r._id} repo={r._id} snaps={s} />}
      </WorkspaceSelect>
    </>
  )
}
function RevisionExplorer({ repo, snaps }: { repo: string; snaps: Snapshot[] }) {
  const [params, setParams] = useSearchParams(),
    rev = snaps.find((s) => s._id === params.get('rev')) ?? snaps[0]
  const q = useRead<Graph>('/snapshots/' + rev._id + '/graph')
  return (
    <>
      <div className="toolbar">
        <label>
          <GitBranch size={15} />
          Revision{' '}
          <select value={rev._id} onChange={(e) => setParams({ repo, rev: e.target.value })}>
            {snaps.map((s) => (
              <option key={s._id} value={s._id}>
                {s.ref}
              </option>
            ))}
          </select>
        </label>
        <code>{rev.revision.slice(0, 12)}</code>
        {rev.aliasCount != null && (
          <span className="sample">{rev.aliasCount} alias references</span>
        )}
        <Link className="textlink" to={'/analysis?repo=' + repo}>
          Compare revisions →
        </Link>
      </div>
      {q.isPending ? (
        <Pending />
      ) : q.error ? (
        <Failure error={q.error} retry={q.refetch} />
      ) : (
        <ExplorerBody key={rev._id} graph={q.data} rev={rev._id} />
      )}
    </>
  )
}
function ExplorerBody({ graph, rev }: { graph: Graph; rev: string }) {
  const [selected, setSelected] = useState(graph.nodes[0]?.path ?? ''),
    [search, setSearch] = useState('')
  const files = graph.nodes.filter((n) => n.path.toLowerCase().includes(search.toLowerCase()))
  return (
    <div className="explorer-layout">
      <section className="panel files">
        <PanelTitle icon={<ListTree />} title="Source files" />
        <SearchBox value={search} onChange={setSearch} label="Find a file" />
        <div className="file-scroll">
          {files.map((f) => (
            <button
              key={f.path}
              className={'file-button ' + (selected === f.path ? 'active' : '')}
              onClick={() => setSelected(f.path)}
            >
              {f.isTest ? <Braces size={13} /> : <FileCode size={13} />}
              <span>{f.path}</span>
            </button>
          ))}
          {!files.length && <p>No matching files.</p>}
        </div>
      </section>
      <GraphPanel graph={graph} selected={selected} onSelect={setSelected} />
      <Inspector path={selected} snapshot={rev} onSelect={setSelected} />
    </div>
  )
}
