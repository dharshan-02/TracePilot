import { aliasResolver } from './aliases.js'
import ts from 'typescript'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { limits } from '../config.js'
import { Problem } from '../lib/errors.js'
export const extensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']
export const parserVersion = 'ts-ast-v4'
const sourceExtensions = {
  '.js': ['.ts', '.tsx', '.js', '.jsx'],
  '.jsx': ['.tsx', '.ts', '.jsx', '.js'],
}

function resolvePath(base: string, typescript: boolean, paths: Set<string>) {
  // TypeScript can name an emitted file in source. JavaScript prefers a literal runtime file.
  if (!typescript && paths.has(base)) return base
  const ext = posix.extname(base)
  if (ext === '.js' || ext === '.jsx') {
    const stem = base.slice(0, -ext.length)
    for (const suffix of sourceExtensions[ext]) {
      if (paths.has(stem + suffix)) return stem + suffix
    }
  } else if (paths.has(base)) return base
  for (const suffix of extensions) {
    if (paths.has(base + suffix)) return base + suffix
  }
  for (const suffix of extensions) {
    const candidate = posix.join(base, 'index' + suffix)
    if (paths.has(candidate)) return candidate
  }
}
const excluded =
  /(^|\/)(?:node_modules|vendor|dist|build|coverage|\.git|\.next|\.env[^/]*|credentials?|secrets?|private[-_]key)(?:[./]|$)|(?:\.min|\.bundle|\.generated|\.d)\.[^.]+$/i
export function configPath(path: string) {
  return /^tsconfig(?:\.[\w-]+)*\.json$/.test(posix.basename(path)) && eligible(path + '.ts')
}
export function eligible(path: string) {
  return (
    path.length <= limits.path &&
    !path.includes('\\') &&
    !Array.from(path).some((c) => c.charCodeAt(0) < 32) &&
    !path.split('/').some((s) => !s || s === '.' || s === '..') &&
    !excluded.test(path) &&
    extensions.includes(posix.extname(path))
  )
}
export const isTest = (path: string) =>
  /(^|\/)(__tests__|tests?)(\/|$)|(^|[/.])(test(-d)?|spec)\.[^.]+$/i.test(path)
export interface Source {
  path: string
  content: string
}
export interface FileRecord extends Source {
  hash: string
  aliasHash?: string
  bytes: number
  isTest: boolean
  language: string
  parseErrors: number
  unresolved: number
  warnings: string[]
}
export interface Evidence {
  line: number
  specifier: string
  kind: string
}
export interface Edge {
  from: string
  to: string
  evidence: Evidence[]
}
export interface Index {
  files: FileRecord[]
  edges: Edge[]
  aliasCount?: number
  configWarnings?: string[]
}
export function indexFiles(sources: Source[], configs: Source[] = []) {
  const aliases = aliasResolver(configs)
  let aliasCount = 0
  const paths = new Set(sources.map((s) => s.path))
  if (
    paths.size !== sources.length ||
    sources.length > limits.files ||
    sources.some((s) => !eligible(s.path))
  )
    throw new Problem(422, 'SOURCE_SCOPE', 'Unsupported, duplicate or excessive source paths.')
  const edges = new Map<string, Edge>()
  let total = 0
  const files = sources.map(({ path, content }) => {
    const bytes = Buffer.byteLength(content)
    total += bytes
    if (bytes > limits.fileBytes || total > limits.totalBytes)
      throw new Problem(422, 'SOURCE_LIMIT', 'Source content exceeds indexing limits.')
    let tree: ts.SourceFile
    try {
      tree = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true)
    } catch (error) {
      if (error instanceof RangeError)
        throw new Problem(422, 'PARSER_LIMIT', 'Source syntax exceeds the parser nesting limit.')
      throw error
    }
    const diagnostics = (tree as ts.SourceFile & { parseDiagnostics: ts.Diagnostic[] })
      .parseDiagnostics
    const warnings = diagnostics
      .slice(0, 8)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '))
    const bindings: string[] = []
    const typescript = /\.tsx?$/.test(path)
    const resolveAlias = aliases.forFile(path)
    let unresolved = 0
    function capture(node: ts.Node, specifier: string, kind: string) {
      const relative = /^\.{1,2}(\/|$)/.test(specifier)
      const lookup = relative
        ? { mapped: false, candidates: [posix.join(posix.dirname(path), specifier)] }
        : resolveAlias(specifier)
      let to: string | undefined
      for (const base of lookup.candidates) {
        to = resolvePath(base, typescript, paths)
        if (to) break
      }
      if (!relative && !to && !lookup.mapped) return
      if (!relative && to) {
        bindings.push(specifier, to)
        aliasCount++
        kind += lookup.mapped ? ' via paths' : ' via baseUrl'
      }
      const line = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
      if (!to) {
        unresolved++
        if (warnings.length < 8)
          warnings.push('Line ' + line + ' · unresolved ' + specifier.slice(0, 128))
        return
      }
      const key = JSON.stringify([path, to])
      const edge = edges.get(key) ?? { from: path, to, evidence: [] }
      if (edge.evidence.length < limits.evidence)
        edge.evidence.push({ line, specifier: specifier.slice(0, 512), kind })
      edges.set(key, edge)
      if (edges.size > limits.edges)
        throw new Problem(422, 'EDGE_LIMIT', 'Snapshot exceeds the dependency edge limit.')
    }
    // Iterative walk also handles deeply nested valid expressions.
    const stack: ts.Node[] = [tree]
    while (stack.length) {
      const node = stack.pop()!
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier))
          capture(
            node,
            node.moduleSpecifier.text,
            ts.isExportDeclaration(node) ? 're-export' : 'import',
          )
      } else if (ts.isImportEqualsDeclaration(node)) {
        // TypeScript represents import x = require("...") separately from call expressions.
        const ref = node.moduleReference
        if (ts.isExternalModuleReference(ref) && ts.isStringLiteralLike(ref.expression))
          capture(node, ref.expression.text, 'import equals')
      } else if (ts.isCallExpression(node)) {
        const [specifier] = node.arguments
        if (specifier && ts.isStringLiteralLike(specifier)) {
          // Only import() accepts a second argument for import options.
          if (node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length <= 2)
            capture(node, specifier.text, 'dynamic import')
          else if (
            node.arguments.length === 1 &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === 'require'
          )
            capture(node, specifier.text, 'require')
        }
      }
      const children: ts.Node[] = []
      ts.forEachChild(node, (child) => {
        children.push(child)
      })
      for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
    }
    return {
      path,
      content,
      ...(bindings.length
        ? { aliasHash: createHash('sha256').update(JSON.stringify(bindings)).digest('hex') }
        : {}),
      hash: createHash('sha256').update(content).digest('hex'),
      bytes,
      isTest: isTest(path),
      language: posix.extname(path).slice(1),
      parseErrors: diagnostics.length,
      unresolved,
      warnings,
    }
  })
  return {
    files: files.sort((a, b) => a.path.localeCompare(b.path)),
    edges: [...edges.values()],
    aliasCount,
    configWarnings: aliases.warnings,
  }
}
