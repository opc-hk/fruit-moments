import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGame, loadLayouts, ready, grid, keyOf } from '../src/physics.js'
import layouts from '../src/layouts.json' with { type: 'json' }
import { checkSave } from '../src/storage.js'
import { today, parseInvite, invite, decodeRule, R } from '../src/rules.js'
import { tablePoint } from '../src/plane.js'
await ready
loadLayouts(layouts)
function move(g, code) {
  const p = code ? grid(code, g, g.current.r) : { x: g.state.aimX, z: g.state.aimZ }
  assert.ok(g.drop(p.x, p.z))
  assert.ok(!g.drop())
  let n = 0
  while (g.busy || g.state.wait) {
    assert.ok(++n < 600)
    g.tick()
  }
  return g.state.score
}
test('开局直接投放合成草莓，加八分；撤回和本地恢复后保持相同待投队列', () => {
  const g = new BoxGame({ mode: 'free', seed: 86 })
  assert.equal(g.current.l, 2)
  assert.equal(g.predict(g.state.aimX, g.state.aimZ).match, true)
  const before = g.save()
  assert.equal(move(g), 8)
  const after = g.save()
  const loaded = checkSave(JSON.parse(JSON.stringify(after)))
  const b = new BoxGame(g.opts, loaded)
  assert.equal(b.state.score, 8)
  b.undo()
  assert.equal(b.state.score, 0)
  assert.equal(b.state.undos, 2)
  assert.deepEqual(b.state.queue, before.state.queue)
  assert.equal(move(b), 8)
  assert.deepEqual(b.state.queue, after.state.queue)
  b.shake()
  while (b.busy) b.tick()
  b.undo()
  assert.equal(b.state.shakes, 0)
  b.dispose()
  g.dispose()
})
test('全部精选题均有单投解、三投解，且猜分题与实际模拟相符', () => {
  for (const [i, l] of layouts.puzzles.entries()) {
    const id = i || layouts.puzzles.length
    for (const [mode, seq, score] of [
      ['one', l.one],
      ['rescue', l.demo],
      ['finish', l.demo],
      ['replay', l.demo],
      ...l.choices.map((c) => ['guess', c.k, c.score]),
    ]) {
      const g = new BoxGame({ mode, layout: id })
      for (let j = 0; j < seq.length; j += 2) move(g, seq.slice(j, j + 2))
      assert.equal(g.over, mode === 'guess' ? 'guess' : 'win', 'layout ' + i + ' ' + mode + ' ' + seq)
      if (mode === 'guess') assert.equal(g.state.score, score, 'layout ' + i + ' ' + seq)
      assert.equal(g.state.moves.join(''), seq)
      g.dispose()
    }
    assert.equal(
      l.choices.filter((c) => c.score === Math.max(...l.choices.map((x) => x.score))).length,
      1
    )
  }
})
test('分享到微信的玩法参数可还原，不接受重复或危险字段，不携带照片', () => {
  const d = today()
  const examples = [
    { mode: 'weekly', date: d },
    { mode: 'rescue', date: d },
    { mode: 'guess', layout: 4, pick: 'B' },
    { mode: 'crisis', layout: 9 },
    { mode: 'one', layout: 12 },
    { mode: 'gift', target: 'three', message: '66' },
    { mode: 'finish', date: d, moves: 'B2D3' },
    { mode: 'replay', date: d, moves: 'D1B3F4' },
    { mode: 'custom', seed: 91, rule: 'x21211', theme: 'room' },
    { mode: 'beat', rule: 'std', seed: 3, score: 123 },
    { mode: 'ring', rule: 'r07', seed: 28, score: 9, theme: 'gold' },
  ]
  for (const o of examples) {
    const u = invite('https://opc-hk.github.io/fruit-moments/?photo=nothing#old', {
      ...o,
      img: 'photo',
      name: 'friend',
    })
    assert.ok(u.length < 201 && !u.includes('photo') && !u.includes('friend'))
    assert.deepEqual(parseInvite(new URL(u).search), o)
  }
  for (const query of [
    'v=1&v=1&mode=one&layout=2',
    'v=1&mode=custom&seed=-1&rule=x01111',
    'v=1&mode=guess&layout=22&pick=Y',
    'v=1&mode=gift&target=8&message=constructor',
    'v=1&mode=one&layout=<img>',
    'v=1&mode=finish&date=' + d + '&moves=F7D1',
    'v=1&mode=rescue&date=20260229',
    'v=2&mode=one&layout=3',
  ])
    assert.throws(() => parseInvite(query))
})
test('前后左右的 24 格双向换算与所有出题组合有效', () => {
  for (const w of [12, 16, 20])
    for (const r of R.slice(0, 7)) {
      const g = { w, d: 12 }
      for (let i = 0; i < 24; i++) {
        const key = 'ABCDEF'[i % 6] + (1 + ((i / 6) | 0))
        const { x, z } = grid(key, g, r)
        assert.equal(keyOf(x, z, g, r), key)
      }
    }
  for (let b = 0; b < 3; b++)
    for (let g = 0; g < 3; g++)
      for (let p = 0; p < 4; p++)
        for (let c = 0; c < 6; c++)
          for (let t = 0; t < 2; t++) {
            const o = decodeRule('x' + b + g + p + c + t)
            assert.equal(o.box, b)
            assert.equal(o.tool, t)
            assert.equal(o.pool, p)
            assert.ok(!(o.time && o.cap))
          }
})
test('暂停和计时规则，最后一投结算，摇匀撤回消耗不返还', () => {
  const g = new BoxGame({ mode: 'custom', seed: 12, rule: 'x11040' })
  assert.equal(g.rules.time, 30)
  move(g)
  g.pause = true
  const time = g.state.clock
  for (let i = 0; i < 500; i++) g.tick()
  assert.equal(g.state.clock, time)
  g.pause = false
  g.state.clock = 29.999
  move(g)
  assert.equal(g.over, 'done')
  assert.equal(g.state.count, 2)
  g.dispose()
  const v = new BoxGame({ mode: 'free' })
  v.state.danger = 3
  assert.ok(!v.canPlay)
  v.state.freeze = 0.5
  for (let i = 0; i < 40; i++) v.tick()
  assert.equal(v.state.danger, 3)
  for (let i = 0; i < 300; i++) v.tick()
  assert.equal(v.over, 'fail')
  v.dispose()
})
test('游戏备份拒绝未知模式、恶意数值、非法队列、重复物体和出界位置', () => {
  const g = new BoxGame({ mode: 'free', seed: 1 })
  for (const mutate of [
    (a) => (a.balls[0].x = NaN),
    (a) => (a.balls[0].id = a.balls[1].id),
    (a) => (a.balls[0].r = 40),
    (a) => (a.opts.mode = 'invalid'),
    (a) => (a.state.bag = [25]),
    (a) => (a.state.seed = -1),
    (a) => (a.state.queue[0].p = 5),
    (a) => (a.state.score = -22),
    (a) => (a.state.width = 0),
    (a) => (a.state.queue = []),
  ]) {
    const save = g.save()
    mutate(save)
    assert.throws(() => checkSave(save))
  }
  g.dispose()
})
test('借位合成后不会产生额外的普通投放，黄金西瓜正确清场', () => {
  const g = new BoxGame({ mode: 'parallax', seed: 33 })
  g.create()
  g.add(7, 2, 3.5, 0)
  g.swapTarget(g.balls[0])
  while (g.busy) g.tick()
  assert.equal(g.state.paper, 0)
  assert.equal(g.state.count, 0)
  assert.equal(g.state.score, 256)
  assert.ok(g.state.firstWon)
  g.combine(g.balls[0], g.add(8, -4, 4, 0))
  assert.equal(g.state.score, 1256)
  assert.equal(g.state.gold, 1)
  g.dispose()
})
test('平面估计拒绝空数据与墙面，接受有支撑的水平点群', () => {
  const origin = { x: 0, y: 0.5, z: 0.5 },
    ray = { x: 0, y: -0.7071, z: -0.7071 }
  const points = Array.from({ length: 12 }, (_, i) => ({
    confidence: 0.8,
    position: { x: ((i % 4) - 1.5) * 0.04, y: 0.002 * (i % 3), z: 0.04 * ((i % 5) - 2) },
  }))
  const pt = tablePoint(points, origin, ray)
  assert.ok(pt && Math.abs(pt.y) < 0.006 && Math.abs(pt.z) < 0.01)
  assert.equal(tablePoint([], origin, ray), null)
  assert.equal(tablePoint(points, origin, { ...ray, y: -0.055 }), null)
  assert.equal(tablePoint(points.slice(0, 2), origin, ray), null)
})
