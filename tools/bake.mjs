import { writeFileSync } from 'node:fs'
import { BoxGame, ready, grid, keyOf, starts } from '../src/physics.js'
import { R } from '../src/rules.js'
await ready
for (const m of ['free', 'classic', 'grow', 'tiny']) new BoxGame({ mode: m }).dispose()
for (const box of ['0', '1'])
  for (const g of ['0', '2']) new BoxGame({ mode: 'custom', rule: 'x' + box + g + '000' }).dispose()
const puzzles = []
function run(save, move) {
  const x = new BoxGame(save.opts, save)
  const { x: u, z: v } = grid(move, x, x.current.r)
  if (!x.drop(u, v)) throw new Error('Unexpected input')
  while (x.busy) x.tick()
  const result = { after: x.height(), score: x.state.score, next: x.save(false) }
  x.dispose()
  return result
}
const queue = (l) => ({ l, r: R[l], p: -1 })
function find(seed) {
  const g = new BoxGame({ mode: 'one', seed })
  const s = g.state
  const level = s.highLevel
  const balls = g.serialize()
  const saved = g.save(false)
  const key = keyOf(s.highX, s.highZ, g, g.current.r)
  const height = g.height()
  g.dispose()
  if (level > 6 || height < 11 || height > 16.7) return
  const keys = Array.from({ length: 24 }, (_, i) => 'ABCDEF'[i % 6] + (1 + ((i / 6) | 0)))
  const d = (k) => Math.abs(key.charCodeAt(0) - k.charCodeAt(0)) + Math.abs(+key[1] - k[1])
  keys.sort((a, b) => d(a) - d(b))
  const trial = keys.slice(0, 3).map((k) => ({ k, ...run(saved, k) }))
  const best = trial.sort((a, b) => a.after - b.after)[0]
  if (best.after > height - 0.18 || !best.score) return
  const line = Math.round((height - Math.min(0.42, (height - best.after) * 0.48)) * 100) / 100
  const one = best.k
  const choices = [{ k: one, score: best.score }]
  for (const k of [keys[18], keys[10], keys[22], keys[5], keys[15]]) {
    const { score } = run(saved, k)
    if (score !== best.score) choices.push({ k, score })
    if (
      choices.length === 3 &&
      choices.filter((c) => c.score === Math.max(...choices.map((c) => c.score))).length === 1
    )
      break
    if (choices.length >= 3) choices.pop()
  }
  if (choices.length < 3) return
  choices.push(...choices.splice(0, (seed + 1) % 3))
  const three = structuredClone(saved)
  three.opts = { mode: 'rescue', seed }
  three.state.rescueLine = line
  three.state.queue = [queue((level + 1) % 3), queue((level + 2) % 3)]
  for (const prefix of ['B2D3', 'D2B3', 'A1F4', 'A4F1', 'B4D4', 'D1C1', keys[23] + keys[19]]) {
    const t1 = run(three, prefix.slice(0, 2))
    if (t1.after <= line) continue
    const t2 = run(t1.next, prefix.slice(2))
    if (t2.after <= line) continue
    for (const k of new Set([one, key])) {
      const t3 = run(t2.next, k)
      if (t3.after < line - 0.05 && t3.score > t2.score)
        return { balls, level, line, choices, one, demo: prefix + k }
    }
  }
}
for (let seed = 1; puzzles.length < 16 && seed <= 150; seed++) {
  const p = find(seed)
  if (!p) continue
  puzzles.push(p)
  console.log('Puzzle', puzzles.length, seed, p.level, p.one, p.demo)
}
if (puzzles.length < 8) throw Error('Need more puzzles')
const bases = starts()
const intro = new BoxGame({ mode: 'free', seed: 6 })
const pile = Array.from({ length: 9 }, () => [
  (intro.random() * 6) | 0,
  intro.random() * 12 - 6,
  intro.random() * 7.8 - 3.9,
])
pile.forEach(([l, x, z], i) => intro.add(l, x, 12 + i * 3.4, z))
intro.seedSettling()
intro.add(2, 2, 12, 4.3)
intro.seedSettling()
bases['16-1'] = intro.serialize()
intro.dispose()
writeFileSync(
  new URL('../src/layouts.json', import.meta.url),
  JSON.stringify({ starts: bases, puzzles }) + '\n'
)
