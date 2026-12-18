import RAPIER from '@dimforge/rapier3d-compat'
import { R, settings, clamp, copy, randomSeed } from './rules.js'
export const ready = RAPIER.init()
export const STEP = 1 / 90
const lengths = (x, y, z) => Math.sqrt(x * x + y * y + z * z)
const between = (a, b) => lengths(a.x - b.x, a.y - b.y, a.z - b.z)
function mulberry(n) {
  let t = (n + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const foundations = [
  [6, -4.98, 3, 2.97],
  [4, 0.13, 2, 3.97],
  [5, 5.42, 2.5, 3.44],
  [3, -6.2, 1.78, -3.98],
  [5, -1.6, 2.5, -3.44],
  [4, 3.05, 2, -3.8],
  [0, 6.7, 1, -4.96],
  [1, -6.54, 4.9, -2],
  [0, -3.5, 5.2, -0.25],
  [3, 0.9, 5.4, -0.1],
  [1, 5.42, 4.5, -1.2],
  [3, -6.17, 7.7, 3.6],
  [1, -1.6, 7, 4.38],
  [0, 6.8, 6, 4.3],
  [2, 2.39, 7.9, 4.27],
  [4, -4.42, 8, -3.45],
  [6, 1, 9.51, -2.32],
  [1, 6.5, 7, -3.8],
  [0, -2, 9.55, 1.76],
]
export const keyOf = (x, z, g, r) =>
  String.fromCharCode(65 + Math.round(5 * clamp(0.5 + x / (g.w - 2 * r), 0, 1))) +
  (1 + Math.round(3 * clamp(0.5 + z / (g.d - 2 * r), 0, 1)))
export const grid = (code, g, r) => ({
  x: ((code.charCodeAt(0) - 65 - 2.5) * (g.w - 2 * r)) / 5,
  z: ((+code[1] - 2.5) * (g.d - 2 * r)) / 3,
})
const baseCache = new Map()
let layouts = []
export function loadLayouts(data) {
  for (const [key, balls] of Object.entries(data.starts)) baseCache.set(key, balls)
  layouts = data.puzzles
}
export const starts = () => Object.fromEntries(baseCache)
export class BoxGame {
  constructor(opts, save, pub = () => {}) {
    this.opts = { ...opts }
    this.rules = settings(opts)
    this.send = pub
    this.history = []
    this.state = save?.state
      ? copy(save.state)
      : {
          id: 0,
          seed: opts.seed || Number(opts.date) || opts.layout || randomSeed(),
          n: 0,
          score: 0,
          count: 0,
          max: 0,
          peak: 0,
          steps: 0,
          bag: [],
          queue: [],
          undos: 3,
          shakes: 1,
          paper: 1,
          wait: 0,
          clock: 0,
          deadline: 0,
          danger: 0,
          freeze: 0,
          doubled: 0,
          expand: 0,
          moves: [],
          height: this.rules.h,
          width: this.rules.w,
          aimX: 0,
          aimZ: 0,
          last: 0,
          combo: 0,
          gold: 0,
          stars: 0,
          top: 0,
          used: 0,
          firstWon: false,
          surprise: false,
          turn: 0,
          stage: 1,
        }
    this.over = null
    this.create()
    if (save) {
      this.loadBodies(save.balls)
      this.history = save.history || []
    } else {
      this.initial()
      this.state.queue = [this.next(), this.next()]
      this.autoAim()
    }
  }
  get w() {
    return this.state.width
  }
  get h() {
    return this.state.height
  }
  get d() {
    return this.rules.d
  }
  get line() {
    return this.state.rescueLine ?? this.h * 0.9
  }
  get current() {
    return this.state.queue[0]
  }
  get canPlay() {
    return !this.busy && !this.over && !this.state.danger && !this.state.wait && !this.pause
  }
  get canUndo() {
    return this.rules.casual && this.state.undos > 0 && this.history.length > 0
  }
  get canShake() {
    return this.rules.casual && this.state.shakes > 0
  }
  random() {
    return mulberry((this.state.seed + Math.imul(++this.state.n, 0x9e3779b9)) | 0)
  }
  create() {
    if (this.world) this.dispose()
    const w = (this.world = new RAPIER.World({ x: 0, y: -98 * this.rules.g, z: 0 }))
    w.timestep = STEP
    w.numSolverIterations = 7
    this.events = new RAPIER.EventQueue(true)
    this.balls = []
    this.sides = []
    this.walls()
    this.quiet = 0
    this.busy = false
    this.age = 0
  }
  walls() {
    const half = this.w / 2,
      deep = this.d / 2
    for (const c of this.sides) this.world.removeCollider(c, false)
    this.sides = []
    const wall = (w, h, d, x, y, z) =>
      this.sides.push(
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(w, h, d)
            .setTranslation(x, y, z)
            .setFriction(0.55)
            .setRestitution(0.12)
        )
      )
    wall(25, 1, 20, 0, -1, 0)
    for (const k of [-1, 1]) {
      wall(1, 30, 20, k * (half + 1), 20, 0)
      wall(25, 30, 1, 0, 20, k * (deep + 1))
    }
  }
  add(l, x, y, z, r = R[l], born = false, p = -1) {
    const c = this.rules.m === 'classic'
    x = clamp(x, -this.w / 2 + r, this.w / 2 - r)
    z = c ? 0 : clamp(z, -this.d / 2 + r, this.d / 2 - r)
    y = Math.max(y, r)
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinearDamping(0.92)
      .setAngularDamping(2.7)
      .setCcdEnabled(true)
    if (c) desc.enabledTranslations(true, true, false).enabledRotations(false, false, true)
    const body = this.world.createRigidBody(desc)
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.ball(r)
        .setFriction(0.58)
        .setRestitution(0.16)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body
    )
    const b = {
      id: ++this.state.id,
      l,
      r,
      x,
      y,
      z,
      p,
      body,
      collider,
      age: born ? 0 : 2,
      angle: 0,
      touched: !born,
    }
    this.balls.push(b)
    return b
  }
  remove(b) {
    this.world.removeRigidBody(b.body)
    this.balls.splice(this.balls.indexOf(b), 1)
  }
  initial() {
    let cacheKey = this.rules.m === 'classic' ? 'flat' : this.w + '-' + this.rules.g
    if (!baseCache.has(cacheKey)) {
      if (this.rules.m === 'classic') {
        for (const [l, x, y] of [
          [5, -5.5, 2.5],
          [4, -0.65, 2],
          [6, 4.95, 3],
          [0, -6.7, 5.8],
          [1, -3.1, 5],
          [2, 1.4, 6],
        ])
          this.add(l, x, y, 0)
      } else {
        for (const [l, x, y, z] of foundations) {
          const s = this.w / 16
          if (this.w === 12 && (y > 6 || (z < 0 && l === 0))) continue
          this.add(l, x * s, y * (s < 1 ? 1.24 : 1), z * s)
        }
      }
      this.seedSettling()
      if (!this.balls.some((b) => b.l === 2)) {
        this.add(2, 0.6, this.height() + 3, 1.7)
        this.seedSettling()
      }
      baseCache.set(cacheKey, this.serialize())
    }
    let start = baseCache.get(cacheKey)
    // Recreate the same sleeping start for every device and restart.
    this.create()
    this.state.id = 0
    this.loadBodies(start)
    if (this.rules.puzzle || this.rules.m === 'crisis') this.puzzle()
    this.state.top = Math.max(...this.balls.map((b) => b.l))
  }
  seedSettling() {
    this.seeding = true
    for (let i = 0; i < 220; i++) this.solve()
    this.seeding = false
    this.state.combo = 0
  }
  puzzle() {
    if (layouts.length) {
      const l = layouts[this.state.seed % layouts.length]
      this.create()
      this.state.id = 0
      this.loadBodies(l.balls)
      if (this.rules.puzzle) {
        this.state.rescueLine = l.line
        this.state.highLevel = l.level
        this.state.demo = l.demo
        this.state.one = l.one
        this.state.choices = l.choices
      }
      return
    }
    const variant = this.state.seed % 8
    const extra = [
      [4, 6.01, -3.7],
      [3, -5.93, -3.5],
      [5, 2.46, -2.76],
      [1, -3.56, 3.79],
      [0, -6.99, 4.91],
      [6, -1.2, -2.4],
      [1, 6.6, 3.92],
      [3, -3.29, 3.85],
      [0, 0.26, 4.92],
      [4, 5.7, 0.13],
      [5, -5.29, -1.9],
      [1, 4, -4.55],
    ]
    extra
      .slice(0, 7 + (variant % 5))
      .forEach(([l, x, z], i) =>
        this.add(l, x + this.random() * 3 - 1.5, 13 + i * 2, z + this.random() * 2 - 1)
      )
    this.seedSettling()
    const balls = this.serialize()
    this.create()
    this.state.id = 0
    this.loadBodies(balls)
    if (this.rules.puzzle) {
      this.state.rescueLine = this.height() - 0.28
      const high = this.highest()
      this.state.highLevel = high.l
      this.state.highX = high.x
      this.state.highZ = high.z
    }
  }
  height() {
    return Math.max(0, ...this.balls.map((b) => b.y + b.r))
  }
  highest() {
    return this.balls.reduce((a, b) => (a.y + a.r >= b.y + b.r ? a : b))
  }
  dispose() {
    this.events?.free()
    this.world?.free()
    this.events = this.world = null
  }
  serialize() {
    return this.balls.map(({ l, x, y, z, r, id }) => ({ l, x, y, z, r, id })).sort((a, b) => a.id - b.id)
  }
  loadBodies(data) {
    const id = this.state.id
    for (const b of data) {
      const n = this.add(b.l, b.x, b.y, b.z, b.r)
      n.id = b.id
      n.body.sleep()
    }
    this.state.id = Math.max(id, ...this.balls.map((b) => b.id))
  }
  save(history = true) {
    return {
      version: 1,
      opts: { ...this.opts },
      state: copy(this.state),
      balls: this.serialize(),
      history: history ? copy(this.history) : [],
    }
  }
  next() {
    const s = this.state,
      g = this.rules,
      index = s.steps++
    let l = 2
    if (g.puzzle) {
      l = g.cap === 1 || index === 2 ? s.highLevel : (s.highLevel + 1 + index) % 3
    } else if (g.pool === 1 || g.pool === 2) l = g.pool - 1
    else if (index || g.pool === 3) {
      if (!s.bag.length) {
        s.bag = g.pool === 3 ? [0, 1, 2, 1, 0, 2] : [0, 1, 2, 3, 0, 1, 2, 3]
        for (let i = s.bag.length - 1; i > 0; i--) {
          let k = Math.floor(this.random() * (i + 1))
          ;[s.bag[i], s.bag[k]] = [s.bag[k], s.bag[i]]
        }
      }
      l = s.bag.pop()
    }
    const p = g.tool && (index + 1) % 5 === 0 ? (g.day >= 0 ? 4 : Math.floor(this.random() * 6)) : -1
    const r = R[l] * (g.day === 4 ? 0.88 + this.random() * 0.24 : 1)
    return { l, r, p }
  }
  predict(x, z) {
    const r = this.current.r
    let y = r,
      target = null
    for (const b of this.balls) {
      const t = (b.r + r) ** 2 - (x - b.x) ** 2 - (z - b.z) ** 2
      if (t > 0 && b.y + Math.sqrt(t) > y) {
        y = b.y + Math.sqrt(t)
        target = b
      }
    }
    return { x, z, y, target, match: target && (target.l === this.current.l || this.current.p === 0) }
  }
  aim(x, z) {
    const s = this.state,
      r = this.current.r
    x = clamp(x, -this.w / 2 + r, this.w / 2 - r)
    z = this.rules.m === 'classic' ? 0 : clamp(z, -this.d / 2 + r, this.d / 2 - r)
    if (this.rules.puzzle && this.rules.m !== 'guess') {
      const code = keyOf(x, z, this, r)
      ;({ x, z } = grid(code, this, r))
    }
    s.aimX = x
    s.aimZ = z
  }
  autoAim() {
    const spots = this.balls
      .filter((b) => b.l === this.current.l && this.predict(b.x, b.z).match)
      .sort((a, b) => b.z - a.z)
    const t = spots[0]
    this.aim(t && !this.rules.puzzle ? t.x : 0, t && !this.rules.puzzle ? t.z : 0)
  }
  drop(x = this.state.aimX, z = this.state.aimZ) {
    if (!this.canPlay || this.state.deadline) return false
    const s = this.state
    this.aim(x, z)
    this.checkpoint()
    const { r, l, p } = this.current
    const { aimX, aimZ } = s
    this.add(l, aimX, Math.max(this.h + 0.8 + r, this.height() + r + 0.4), aimZ, r, true, p)
    s.count++
    s.combo = 0
    s.last = 0
    if (this.rules.puzzle) s.moves.push(keyOf(aimX, aimZ, this, r))
    s.queue.shift()
    s.queue.push(this.next())
    this.activate()
    this.send('drop', { l, x: aimX, z: aimZ })
    return true
  }
  checkpoint() {
    if (this.rules.casual) {
      this.history.push(this.save(false))
      if (this.history.length > 3) this.history.shift()
    }
  }
  activate() {
    this.busy = true
    this.quiet = this.age = 0
  }
  undo() {
    if (!this.canUndo) return
    const left = this.state.undos - 1,
      shakes = this.state.shakes,
      used = this.state.used + 1
    const saved = this.history.pop()
    this.state = { ...saved.state, undos: left, shakes: Math.min(shakes, saved.state.shakes), used }
    this.create()
    this.loadBodies(saved.balls)
    this.over = null
    this.send('reset')
  }
  shake() {
    if (!this.canShake || this.busy) return
    this.checkpoint()
    this.state.shakes--
    this.state.used++
    this.state.combo = 0
    this.state.last = 0
    for (const b of this.balls) {
      b.body.setLinvel(
        {
          x: 14 * (this.random() - 0.5),
          y: 4 + this.random() * 7,
          z: this.rules.m === 'classic' ? 0 : 13 * (this.random() - 0.5),
        },
        true
      )
    }
    this.activate()
  }
  swapTarget(b) {
    if (!this.canPlay || !this.state.paper || !this.balls.includes(b) || b.l >= 8) return false
    this.checkpoint()
    this.state.paper--
    this.state.combo = 0
    this.state.last = 0
    this.activate()
    this.combine(b)
    return true
  }
  combine(a, b) {
    const s = this.state
    const l = Math.max(a.l, b?.l ?? 0) + 1
    const [x, y, z] = ['x', 'y', 'z'].map((k) => (b ? (a[k] + b[k]) / 2 : a[k]))
    this.remove(a)
    if (b) this.remove(b)
    if (l === 9) {
      for (const n of [...this.balls]) if (n.l < 4 && between(n, { x, y, z }) < 6) this.remove(n)
      if (!this.seeding) s.gold++
    } else {
      const n = this.add(l, x, y, z, R[l], true)
      n.body.setLinvel({ x: 0, y: 1.6, z: 0 }, true)
    }
    if (this.seeding) return
    const chain = ++s.combo
    const multiplier = chain >= 5 ? 3 : chain >= 3 ? 2 : chain === 2 ? 1.5 : 1
    const extra = this.rules.day === 5 && chain >= 2 ? 2 ** (l - 1) : 0
    const points = l === 9 ? 1000 : (2 ** l * multiplier + extra) * (s.doubled ? 2 : 1)
    s.score += points
    s.last += points
    s.max = Math.max(s.max, chain)
    s.top = Math.max(s.top, l)
    s.stars++
    if (s.stars % 4 === 0) s.paper = Math.min(2, s.paper + 1)
    if (l === 8) s.firstWon = true
    this.send('merge', { x, y, z, l, chain, points, source: l - 1 })
  }
  power(b, neighbor) {
    const p = b.p,
      s = this.state
    b.p = -1
    this.send('power', { p, x: b.x, y: b.y, z: b.z })
    if (p === 0 && neighbor?.l < 8) {
      b.l = neighbor.l
      this.combine(b, neighbor)
      return
    }
    if (p === 1) {
      for (const n of [...this.balls]) if (n === b || (n.l < 4 && between(n, b) < 4.5)) this.remove(n)
    }
    if (p === 2)
      for (const n of this.balls) {
        const dist = between(n, b)
        if (n !== b && n.l === b.l && dist < 10 && dist > 0.01)
          n.body.setLinvel({ x: (b.x - n.x) * 3, y: 5, z: (b.z - n.z) * 3 }, true)
      }
    if (p === 3) s.freeze = 9
    if (p === 4) s.doubled = 4
    if (p === 5) s.surprise = true
  }
  solve() {
    this.world.step(this.events)
    let activity = false
    const byHandle = new Map()
    for (const b of this.balls) {
      byHandle.set(b.collider.handle, b)
      if (!b.body.isSleeping()) {
        const pos = b.body.translation()
        b.x = pos.x
        b.y = pos.y
        b.z = pos.z
        const v = b.body.linvel()
        if (v.x * v.x + v.y * v.y + v.z * v.z > 0.6) activity = true
        b.angle = clamp(b.angle - v.x * STEP * 0.04, -0.35, 0.35) * 0.974
      }
      b.age += STEP
    }
    const pairs = []
    this.events.drainCollisionEvents((h1, h2, start) => {
      if (!start) return
      let a = byHandle.get(h1),
        b = byHandle.get(h2)
      if (!a && !b) return
      if (!a || (b && b.id < a.id)) [a, b] = [b, a]
      if (!this.seeding && (!a.touched || (b && !b.touched))) this.send('hit', b || a)
      a.touched = true
      if (b) b.touched = true
      if (a.p >= 0 || b?.p >= 0 || a.l === b?.l) pairs.push([a, b])
    })
    pairs.sort((p, q) => p[0].id - q[0].id || (p[1]?.id ?? 0) - (q[1]?.id ?? 0))
    for (const [a, b] of pairs) {
      if (!this.balls.includes(a) || (b && !this.balls.includes(b))) continue
      if (a.p >= 0) this.power(a, b)
      if (b?.p >= 0 && this.balls.includes(b)) this.power(b, a)
      if (a.l === b?.l && this.balls.includes(a) && this.balls.includes(b)) this.combine(a, b)
      activity = true
    }
    return activity
  }
  finishMove() {
    const s = this.state,
      g = this.rules
    this.busy = false
    for (const b of this.balls) b.body.sleep()
    s.peak = this.height()
    if (s.doubled) s.doubled--
    if (g.m === 'grow') {
      const e = [1000, 3000, 5000, 10000].filter((v) => s.score >= v).length
      if (e > s.expand) {
        s.height = g.h + (e >= 3 ? 6 : 2)
        s.width = g.w + (e >= 2 ? 4 : 0)
        s.expand = e
        this.walls()
        this.send('grow', e)
      }
    }
    if (g.puzzle) {
      if (g.m === 'guess') this.over = 'guess'
      else if (s.peak <= this.line) s.wait = 1
      else if (s.count >= g.cap) this.over = 'fail'
    } else if (g.m === 'crisis' && s.firstWon) this.over = 'win'
    else if (g.m === 'weekly' && [0, 6].includes(g.day) && s.gold) this.over = 'win'
    else if ((g.cap && s.count >= g.cap) || s.deadline) this.over = g.m === 'crisis' ? 'fail' : 'done'
    else if (s.peak > this.line) s.danger = s.danger || 3
    else s.danger = 0
    if (g.m === 'duo' && s.count > 0 && Math.floor(s.count / 10) > s.turn) {
      s.turn++
      this.send('pass', s.turn)
    }
    // A saved game and a continuous play session must start each throw with the
    // same contact pairs and solver caches. Replay from the canonical resting pose.
    const snapshot = this.serialize()
    this.create()
    this.loadBodies(snapshot)
    this.aim(s.aimX, s.aimZ)
    this.send('settled')
    if (this.over) this.send('end', this.over)
  }
  tick() {
    if (this.over || this.pause) return
    const s = this.state,
      g = this.rules
    if (s.freeze > 0) s.freeze = Math.max(0, s.freeze - STEP)
    if (s.count && g.time) {
      s.clock += STEP
      if (s.clock >= g.time) {
        s.deadline = 1
        if (!this.busy) this.over = 'done'
      }
    }
    if (s.wait) {
      s.wait = Math.max(0, s.wait - STEP)
      if (!s.wait) this.over = 'win'
    } else if (this.busy) {
      this.age += STEP
      this.quiet = this.solve() ? 0 : this.quiet + 1
      if (this.quiet >= 12 || this.age > 4.5) this.finishMove()
      return
    } else if (s.danger && s.freeze <= 0) {
      s.danger = Math.max(0, s.danger - STEP)
      if (!s.danger) this.over = 'fail'
    }
    if (this.over) this.send('end', this.over)
  }
}
