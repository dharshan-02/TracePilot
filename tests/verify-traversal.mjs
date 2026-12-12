import { traverse, reverseGraph } from '../server/dist/analysis/impact.js'
import assert from 'node:assert/strict'
// Each of nine possible directed imports has one bit, including self-imports.
const files = ['a', 'b', 'c']
let checked = 0
for (let mask = 0; mask < 512; mask++) {
  const edges = []
  const d = files.map((_, i) => files.map((_, j) => (i === j ? 0 : Infinity)))
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      if (mask & (1 << (3 * i + j))) {
        edges.push({ from: files[i], to: files[j] })
        d[i][j] = Math.min(1, d[i][j])
      }
  // Floyd-Warshall follows original imports from the candidate to each changed file.
  // TracePilot searches in the opposite direction, starting at all changed files.
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j])
  const reverse = reverseGraph(edges)
  // Try all seven non-empty sets of changed files.
  for (let subset = 1; subset < 8; subset++) {
    const seeds = files.filter((_, i) => subset & (1 << i))
    const result = traverse([...seeds].reverse(), reverse)
    assert.deepEqual(result, traverse([...seeds, seeds[0]], reverse))
    for (let i = 0; i < 3; i++) {
      const value = result.get(files[i])
      const expected = Math.min(...seeds.map((seed) => d[i][files.indexOf(seed)]))
      assert.equal(value?.distance ?? Infinity, expected)
      if (!value) continue
      assert.equal(d[i][files.indexOf(value.seed)], expected)
      assert.ok(seeds.includes(value.seed))
      if (expected > 0) {
        assert.ok(edges.some((e) => e.from === files[i] && e.to === value.next))
        assert.equal(result.get(value.next).distance, expected - 1)
      } else assert.equal(value.next, null)
    }
    checked++
  }
}
console.log(
  'Floyd-Warshall cross-check passed:',
  checked,
  'graph/seed combinations, including loops and disconnected vertices',
)
