import { useEffect, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useReactFlow,
  ReactFlowProvider,
  type NodeProps,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Braces, FileCode2, FlaskConical, GitFork, Network } from 'lucide-react'
import type { Graph, ModuleNode, SavedReport, FileDetail } from '../lib/types'
import { useRead } from '../lib/api'
import { Badge, Failure, PanelTitle, Pending, SearchBox } from '../components/ui'
type DisplayNode = Node<{ file: ModuleNode; state: string }, 'module'>
function Module({ data, selected }: NodeProps<DisplayNode>) {
  const { file, state } = data,
    Icon = file.isTest ? FlaskConical : FileCode2
  return (
    <div className={'module ' + state + (selected ? ' selected' : '')} title={file.path}>
      <Handle type="target" position={Position.Left} />
      <Icon size={15} />
      <div>
        <strong>{file.path.split('/').at(-1)}</strong>
        <small>
          {file.presence === 'baseline' ? 'Deleted · ' : ''}
          {state === 'neutral' ? (file.isTest ? 'Test file' : 'Module') : state}
        </small>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
const nodeTypes = { module: Module }
export function classifications(report?: SavedReport) {
  const states = new Map<string, string>()
  for (const c of report?.result.changes ?? []) states.set(c.path, 'changed')
  for (const i of report?.result.impact ?? [])
    states.set(i.path, i.distance === 1 ? 'direct' : 'indirect')
  return states
}
function Canvas({
  graph,
  selected,
  onSelect,
  states,
}: {
  graph: Graph
  selected: string
  onSelect: (s: string) => void
  states: Map<string, string>
}) {
  const { fitView } = useReactFlow()
  const layout = useMemo(() => {
    const nodes = [...graph.nodes].sort((a, b) => a.path.localeCompare(b.path))
    const rev = new Map<string, string[]>(),
      out = new Set<string>()
    for (const e of graph.edges) {
      out.add(e.from)
      rev.set(e.to, [...(rev.get(e.to) ?? []), e.from])
    }
    const queue = nodes.filter((f) => !out.has(f.path)).map((f) => f.path),
      depth = new Map(queue.map((p) => [p, 0]))
    for (let i = 0; i < queue.length; i++)
      for (const neighbor of rev.get(queue[i]) ?? []) {
        if (!depth.has(neighbor)) {
          depth.set(neighbor, depth.get(queue[i])! + 1)
          queue.push(neighbor)
        }
      }
    const max = Math.max(0, ...depth.values()),
      rows = new Map<number, number>()
    const positions = nodes.map((n) => {
      const col = max - (depth.get(n.path) ?? 0),
        row = rows.get(col) ?? 0
      rows.set(col, row + 1)
      return {
        id: n.path,
        type: 'module' as const,
        position: { x: col * 196, y: row * 82 },
        data: { file: n, state: states.get(n.path) ?? 'neutral' },
      }
    })
    const height = Math.max(0, ...rows.values())
    for (const n of positions) n.position.y += (height - rows.get(n.position.x / 196)!) * 40
    return {
      nodes: positions,
      edges: graph.edges.map((e) => ({
        id: JSON.stringify([e.from, e.to]),
        source: e.from,
        target: e.to,
        type: 'smoothstep',
        style: {
          stroke:
            states.has(e.from) && states.has(e.to)
              ? 'var(--accent)'
              : e.presence === 'baseline'
                ? '#75c3bc'
                : '#69758c',
          strokeWidth: states.has(e.from) && states.has(e.to) ? 1.8 : 1,
          strokeDasharray: e.presence === 'baseline' ? '4 3' : undefined,
        },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#8e98ac', width: 15, height: 15 },
      })),
    }
  }, [graph, states])
  useEffect(() => {
    const t = setTimeout(() => {
      void fitView({ padding: 0.12, maxZoom: 1.2 })
    }, 40)
    return () => clearTimeout(t)
  }, [layout, fitView])
  return (
    <ReactFlow
      nodes={layout.nodes.map((n) => ({ ...n, selected: n.id === selected }))}
      edges={layout.edges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, n) => onSelect(n.id)}
      nodesDraggable={false}
      nodesConnectable={false}
      minZoom={0.08}
      maxZoom={2.5}
      fitView
      colorMode="dark"
      proOptions={{ hideAttribution: true }}
    >
      <Background color="#414653" gap={17} size={1} />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}
export function GraphPanel({
  graph,
  selected,
  onSelect,
  report,
}: {
  graph: Graph
  selected: string
  onSelect: (s: string) => void
  report?: SavedReport
}) {
  const [filter, setFilter] = useState('all'),
    [list, setList] = useState(
      () => Boolean(report) && window.matchMedia('(max-width: 560px)').matches,
    ),
    [search, setSearch] = useState('')
  const states = useMemo(() => classifications(report), [report])
  const focus =
    filter === 'affected' && !states.has(selected)
      ? (report?.result.changes[0]?.path ?? selected)
      : selected
  const center = filter === 'neighbors' || graph.nodes.length > 80 ? focus : ''
  const visible = useMemo(() => {
    let nodes = graph.nodes
    if (filter === 'affected') nodes = nodes.filter((n) => states.has(n.path))
    if (filter === 'neighbors' || nodes.length > 80) {
      const adjacent = new Set([center])
      for (const e of graph.edges) {
        if (e.from === center) adjacent.add(e.to)
        if (e.to === center) adjacent.add(e.from)
      }
      nodes = nodes
        .filter((n) => adjacent.has(n.path))
        .sort(
          (a, b) =>
            Number(b.path === center) - Number(a.path === center) || a.path.localeCompare(b.path),
        )
        .slice(0, 80)
    }
    const paths = new Set(nodes.map((n) => n.path))
    return { nodes, edges: graph.edges.filter((e) => paths.has(e.from) && paths.has(e.to)) }
  }, [graph, filter, states, center])
  const matches = visible.nodes.filter((n) => n.path.toLowerCase().includes(search.toLowerCase()))
  return (
    <section className="panel graph-panel">
      <PanelTitle
        icon={<Network />}
        title={report ? 'Impact graph' : 'Dependency graph'}
        aside={
          <button className="compact" onClick={() => setList(!list)}>
            {list ? 'Graph view' : 'List view'}
          </button>
        }
      />
      <div className="graph-tools">
        <span>
          {visible.nodes.length} / {graph.nodes.length} files
        </span>
        <select
          aria-label="Graph filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">
            {graph.nodes.length > 80 ? 'Bounded neighborhood' : 'All files'}
          </option>
          {report && <option value="affected">Changed & impacted</option>}
          <option value="neighbors">Selected neighborhood</option>
        </select>
      </div>
      {!visible.nodes.length ? (
        <div className="empty">No changed or impacted files in this comparison.</div>
      ) : list ? (
        <div className="graph-list">
          <SearchBox value={search} onChange={setSearch} label="Find graph file" />
          {matches.length === 0 && (
            <p className="notice" role="status">
              No files match this search and filter.
            </p>
          )}
          {matches.map((n) => (
            <button
              className={'file-button' + (selected === n.path ? ' active' : '')}
              aria-pressed={selected === n.path}
              key={n.path}
              onClick={() => onSelect(n.path)}
            >
              <Braces size={14} />
              {n.path}
              <Badge tone={states.get(n.path)}>{states.get(n.path) ?? 'neutral'}</Badge>
            </button>
          ))}
        </div>
      ) : (
        <div className="canvas">
          <ReactFlowProvider>
            <Canvas graph={visible} states={states} selected={focus} onSelect={onSelect} />
          </ReactFlowProvider>
        </div>
      )}
      <div className="legend">
        <span>
          <GitFork size={14} />
          Importer → dependency
        </span>
        {report &&
          ['changed', 'direct', 'indirect', 'neutral'].map((s) => (
            <span key={s}>
              <i className={s} />
              {s}
            </span>
          ))}
      </div>
    </section>
  )
}
export function Inspector({
  snapshot,
  path,
  onSelect,
}: {
  snapshot: string
  path: string
  onSelect: (p: string) => void
}) {
  const q = useRead<FileDetail>(
    '/snapshots/' + snapshot + '/file?path=' + encodeURIComponent(path),
    !!path,
  )
  if (!path) return null
  return (
    <section className="panel inspector">
      <PanelTitle icon={<FileCode2 />} title="File inspector" />
      {q.isPending ? (
        <Pending />
      ) : q.error ? (
        <Failure error={q.error} retry={q.refetch} />
      ) : (
        <div className="panel-content">
          <h3 className="filepath">{path}</h3>
          <Badge tone={q.data.file.parseErrors ? 'amber' : 'teal'}>
            {q.data.file.parseErrors ? 'Syntax warnings' : 'Parsed'}
          </Badge>
          {q.data.file.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
          {(['imports', 'importers'] as const).map((key) => (
            <div className="relations" key={key}>
              <h4>
                {key === 'imports' ? 'Imports' : 'Imported by'} · {q.data[key].length}
              </h4>
              {q.data[key].length === 0 ? (
                <small>No recorded relationships.</small>
              ) : (
                q.data[key].map((e) => {
                  const p = key === 'imports' ? e.to : e.from
                  return (
                    <div key={p}>
                      <button className="path-btn" onClick={() => onSelect(p)}>
                        {p}
                      </button>
                      {e.evidence.map((e, i) => (
                        <code key={i}>
                          L{e.line} · {e.kind} {e.specifier}
                        </code>
                      ))}
                    </div>
                  )
                })
              )}
            </div>
          ))}
          <details>
            <summary>View source</summary>
            <pre>{q.data.file.content || '(empty file)'}</pre>
          </details>
        </div>
      )}
    </section>
  )
}
