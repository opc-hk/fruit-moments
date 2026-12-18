import { clamp } from './rules.js'
import { paintedPhoto } from './art.js'
// Canvas projection is used only when the browser has no usable WebGL 2 context.
// The 3D rigid bodies and input plane remain the same.
export class FlatView {
  constructor(el, art) {
    this.el = el
    this.art = art
    this.ctx = el.getContext('2d')
    if (!this.ctx) throw Error('Canvas not available')
    this.quality = 1.6
    this.reset()
    this.resize()
    this.colors([])
  }
  colors(photos) {
    this.maps = this.art.map((a, i) => (photos[i] ? paintedPhoto(i, photos[i]) : a.im))
    this.dirty = true
  }
  reset() {
    this.yaw = 0.22
    this.pitch = 0.24
    this.dirty = true
  }
  orbit(x, y) {
    this.yaw -= 0.009 * x
    this.pitch = clamp(this.pitch + 0.006 * y, 0.08, 1.21)
    this.dirty = true
  }
  resize() {
    this.width = this.el.clientWidth
    this.height = this.el.clientHeight
    const d = this.quality
    this.el.width = this.width * d
    this.el.height = this.height * d
    this.ctx.setTransform(d, 0, 0, d, 0, 0)
    this.dirty = true
  }
  project({ x, y, z }) {
    const a = this.yaw,
      b = this.pitch,
      h = this.h
    const v = x * Math.sin(a) + z * Math.cos(a)
    return {
      x: this.width / 2 + this.k * (x * Math.cos(a) - z * Math.sin(a)),
      y: this.height / 2 + this.k * (v * Math.sin(b) - (y - h / 2) * Math.cos(b)),
      z: v * Math.cos(b) + (y - h / 2) * Math.sin(b),
    }
  }
  render(g, time, opt) {
    const t = this.ctx,
      w = this.width,
      h = this.height,
      l = g.w / 2,
      d = g.d / 2,
      s = g.state
    const span = (a, b) => Math.abs(a * Math.cos(this.yaw)) + Math.abs(b * Math.sin(this.yaw))
    this.h = g.h + 1.3
    this.k = Math.min(
      w / (span(g.w, g.d) + 2),
      h / ((g.h + 10) * Math.cos(this.pitch) + span(g.d, g.w) * Math.sin(this.pitch) + 1)
    )
    const k = this.k
    t.clearRect(0, 0, w, h)
    const p = (x, y, z) => this.project({ x, y, z })
    const poly = (points, fill, stroke, weight = 2) => {
      t.beginPath()
      points.forEach(({ x, y }, i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)))
      if (fill) {
        t.fillStyle = fill
        t.fill()
      }
      if (stroke) {
        t.strokeStyle = stroke
        t.lineWidth = weight
        t.stroke()
      }
    }
    const footprint = (y) => [p(-l, y, -d), p(l, y, -d), p(l, y, d), p(-l, y, d), p(-l, y, -d)]
    const f = footprint(0),
      b = footprint(-2.35),
      top = footprint(g.h)
    t.save()
    t.lineJoin = 'round'
    t.lineCap = 'round'
    t.shadowBlur = 15
    t.shadowColor = '#47170094'
    t.shadowOffsetY = 10
    poly(b, '#ba4222', '#bd4b20', k * 0.8)
    t.shadowBlur = 0
    t.shadowOffsetY = 0
    for (let i = 0; i < 4; i++) {
      poly([b[i], b[i + 1], f[i + 1], f[i], b[i]], '#ff7348', '#ff7548', k * 0.76)
      poly([f[i], f[i + 1], top[i + 1], top[i]], '#afffff19')
    }
    poly(f, '#ffdfa8', '#bef9e8', k * 0.58)
    const draw = (item, alpha = 1) => {
      const { x, y } = this.project(item),
        r = k * item.r * 1.3
      t.globalAlpha = alpha
      t.shadowBlur = k * 0.4
      t.shadowColor = '#62230788'
      t.shadowOffsetY = 3
      t.drawImage(this.maps[item.l], x - r, y - r, 2 * r, 2 * r)
      t.shadowBlur = 0
      t.shadowOffsetY = 0
      t.globalAlpha = 1
    }
    const aim = g.predict(s.aimX, s.aimZ)
    for (const ball of [...g.balls].sort((u, v) => this.project(u).z - this.project(v).z))
      draw(ball, opt.see && ball !== aim.target ? 0.3 : 1)
    for (let i = 0; i < 4; i++) {
      poly([f[i], top[i]], null, '#e7fffecb', 0.34 * k)
      poly([top[i], { x: top[i].x, y: top[i].y + k }], null, '#fc8051', 0.64 * k)
    }
    poly(top, null, '#eeffffe0', 0.2 * k)
    if (g.rules.puzzle || g.height() >= g.line * 0.74) {
      t.setLineDash([7, 5])
      poly(footprint(g.line), null, '#fc4835', 2)
      t.setLineDash([])
    }
    if (g.canPlay && !opt.parallax) {
      const x = s.aimX,
        z = s.aimZ,
        y = g.h + g.current.r + 0.7
      t.setLineDash([0.04 * k, 0.5 * k])
      poly([p(x, y, z), p(x, aim.y - g.current.r, z)], null, '#fff', k * 0.17)
      t.setLineDash([])
      draw({ ...g.current, x, y, z })
    }
    const target = opt.parallax || (g.canPlay && aim.match ? aim.target : null)
    if (target) {
      const pt = this.project(target)
      t.beginPath()
      t.arc(pt.x, pt.y, k * target.r * 1.06, 0, Math.PI * 2)
      t.lineWidth = 3
      t.strokeStyle = '#fffeb9'
      t.shadowBlur = 9
      t.shadowColor = '#ffb700'
      t.stroke()
    }
    t.restore()
    this.dirty = false
  }
}
