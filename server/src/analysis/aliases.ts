import { posix } from 'node:path'
import ts from 'typescript'
import type { Source } from './indexer.js'

type Mapping = { key: string; targets: string[]; dir: string }
type Config = { base?: string; rules: Mapping[] }
const empty: Config = { rules: [] }
function safe(value: string) {
  return value.length <= 512 && !value.startsWith('/') && !/[:\\\p{Cc}]/u.test(value)
}
function join(dir: string, path: string) {
  if (!safe(path)) return
  const target = posix.join(dir, path)
  if (target !== '..' && !target.startsWith('../') && safe(target)) return target
}

// Parse JSONC as data only. No compiler host, require(), plugin execution or filesystem reads.
export function aliasResolver(configs: Source[]) {
  const files = new Map(configs.map((c) => [c.path, c.content]))
  const parsed = new Map<string, Config>(),
    warnings = new Set<string>()
  function read(path: string, chain: string[] = []): Config {
    const cached = parsed.get(path)
    if (cached) return cached
    const dir = posix.dirname(path)
    const warn = (reason: string) => warnings.add(path + ' · ' + reason)
    if (chain.includes(path) || chain.length >= 12) {
      warn('Cyclic or excessive configuration inheritance.')
      return empty
    }
    let cfg
    try {
      const data = ts.parseConfigFileTextToJson(path, files.get(path)!)
      if (data.error || !data.config || typeof data.config !== 'object') throw Error()
      cfg = data.config
    } catch {
      warn('Invalid TypeScript configuration. Some aliases may be missing.')
      return empty
    }
    let parent = empty
    if (cfg.extends !== undefined) {
      const base =
        typeof cfg.extends === 'string' && /^\.\.?[/]/.test(cfg.extends)
          ? join(dir, cfg.extends)
          : undefined
      const inherited = base && [base, base + '.json'].find((p) => files.has(p))
      if (inherited) parent = read(inherited, [...chain, path])
      else warn('Only local tsconfig files support inheritance.')
    }
    const options = cfg.compilerOptions ?? {}
    const config = { ...parent }
    if (options.baseUrl !== undefined) {
      config.base = typeof options.baseUrl === 'string' ? join(dir, options.baseUrl) : undefined
      if (!config.base) warn('Invalid or out-of-scope baseUrl.')
    }
    if (options.paths !== undefined) {
      config.rules = []
      const entries =
        options.paths && typeof options.paths === 'object' && !Array.isArray(options.paths)
          ? Object.entries(options.paths)
          : []
      if (!entries.length || entries.length > 128)
        warn('Empty or unsupported paths map (maximum 128 entries).')
      else
        for (const [key, list] of entries) {
          if (
            !key ||
            !safe(key) ||
            key.split('*').length > 2 ||
            !Array.isArray(list) ||
            !list.length ||
            list.length > 8 ||
            !list.every((t) => typeof t === 'string' && safe(t) && t.split('*').length <= 2)
          ) {
            warn('Skipped invalid path mapping.')
            continue
          }
          config.rules.push({ key, targets: list, dir })
        }
      // Exact aliases win, then the longest matching prefix before the wildcard.
      const priority = (m: Mapping) => (m.key.includes('*') ? m.key.indexOf('*') : Infinity)
      config.rules.sort((a, b) => priority(b) - priority(a))
    }
    parsed.set(path, config)
    return config
  }
  const scopes = new Map<string, Config>()
  for (const name of files.keys())
    if (posix.basename(name) === 'tsconfig.json') scopes.set(posix.dirname(name), read(name))
  function forFile(path: string) {
    let dir = posix.dirname(path)
    while (!scopes.has(dir) && dir !== '.') dir = posix.dirname(dir)
    const cfg = scopes.get(dir) ?? empty
    return (specifier: string) => {
      const candidates: string[] = []
      if (!safe(specifier) || specifier.split('/').includes('..'))
        return { candidates, mapped: false }
      for (const { key, targets, dir } of cfg.rules) {
        const [prefix, suffix] = key.split('*')
        const wildcard = suffix !== undefined
        if (
          wildcard
            ? !specifier.startsWith(prefix) ||
              !specifier.endsWith(suffix) ||
              specifier.length < prefix.length + suffix.length
            : specifier !== key
        )
          continue
        const match = wildcard
          ? specifier.slice(prefix.length, specifier.length - suffix.length)
          : ''
        for (const target of targets) {
          const candidate = join(
            cfg.base ?? dir,
            target.replace('*', () => match),
          )
          if (candidate) candidates.push(candidate)
        }
        return { candidates, mapped: true }
      }
      const base = cfg.base && join(cfg.base, specifier)
      if (base) candidates.push(base)
      return { candidates, mapped: false }
    }
  }
  return { forFile, warnings: [...warnings] }
}
