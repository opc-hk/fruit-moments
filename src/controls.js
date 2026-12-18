import { COLORS } from './rules.js'
import { $ } from './icons.js'
import { grid, keyOf } from './physics.js'
export class Controls {
  constructor(app) {
    const pad = (this.pad = $('#pad')),
      can = $('#view'),
      look = $('#look')
    this.app = app
    this.radar = $('#radar')
    this.knob = $('#knob')
    const active = new Set()
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') active.add(e.pointerId)
        if (active.size > 1) this.cancel()
        if (!app.modal) app.sound.start()
      },
      true
    )
    const forget = (e) => active.delete(e.pointerId)
    window.addEventListener('pointerup', forget, true)
    window.addEventListener('pointercancel', forget, true)
    window.addEventListener('blur', () => {
      active.clear()
      this.cancel()
    })
    pad.onpointerdown = (e) => {
      if (e.target !== pad || e.button || !e.isPrimary || active.size > 1 || !app.input()) return
      pad.setPointerCapture(e.pointerId)
      this.original = { x: app.game.state.aimX, z: app.game.state.aimZ }
      this.drag = e.pointerId
      this.map = this.projector()
      pad.classList.add('active')
      const r = this.knob.getBoundingClientRect()
      const dx = e.clientX - (r.x + r.width / 2),
        dy = e.clientY - (r.y + r.height / 2)
      this.offset = Math.hypot(dx, dy) < r.width * 0.68 ? { x: dx, y: dy } : { x: 0, y: 0 }
      this.point(e)
    }
    pad.onpointermove = (e) => {
      if (this.drag === e.pointerId) this.point(e)
    }
    pad.onpointerup = (e) => {
      if (this.drag !== e.pointerId) return
      this.point(e)
      const drop = !this.out && app.input()
      this.cancel(!drop)
      if (drop) {
        if (app.prefs.confirm) {
          app.confirmAim = true
          app.hud()
        } else app.drop()
      }
    }
    pad.onpointercancel = () => this.cancel()
    pad.onlostpointercapture = (e) => {
      if (this.drag === e.pointerId) this.cancel()
    }
    can.onpointerdown = (e) => {
      if (e.button || !e.isPrimary || active.size > 1 || app.modal || app.view.ar) return
      can.setPointerCapture(e.pointerId)
      this.orbit = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
    can.onpointermove = (e) => {
      if (this.orbit?.id !== e.pointerId || app.modal || app.view.ar) return
      const dx = e.clientX - this.orbit.x,
        dy = e.clientY - this.orbit.y
      app.view.orbit(dx, dy)
      this.orbit.x = e.clientX
      this.orbit.y = e.clientY
      app.dirty = true
    }
    can.onpointerup = can.onpointercancel = can.onlostpointercapture = () => (this.orbit = null)
    look.onpointerdown = (e) => {
      if (!app.modal) {
        look.setPointerCapture(e.pointerId)
        app.see = true
        app.dirty = true
        look.classList.add('on')
      }
    }
    look.onpointerup = look.onpointercancel = look.onlostpointercapture = () => this.clearLook()
    for (const node of [look, pad, can]) node.oncontextmenu = (e) => e.preventDefault()
    window.addEventListener('keydown', (e) => {
      if (app.modal || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        app.act('pause')
        return
      }
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
      const g = app.game
      if (!app.input()) return
      if (e.code === 'Space' || (e.key === 'Enter' && e.target.tagName !== 'BUTTON')) {
        e.preventDefault()
        if (!e.repeat) app.drop()
        return
      }
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      const d = e.key.slice(5),
        h = { Left: -1, Right: 1 }[d] || 0,
        v = { Up: -1, Down: 1 }[d] || 0
      const { s, c } = this.projector()
      const dx = g.rules.puzzle ? (h * (g.w - 2 * g.current.r)) / 5 : (h * c + v * s) * 0.6
      const dz = g.rules.puzzle ? (v * (g.d - 2 * g.current.r)) / 3 : (v * c - h * s) * 0.6
      g.aim(g.state.aimX + dx, g.state.aimZ + dz)
      app.dirty = true
      app.hud()
    })
  }
  clearLook() {
    this.app.see = false
    this.app.dirty = true
    $('#look').classList.remove('on')
  }
  cancel(restore = true) {
    if (restore && this.original && this.drag != null) this.app.game.aim(this.original.x, this.original.z)
    this.original = null
    this.drag = null
    this.orbit = null
    this.out = false
    this.pad.classList.remove('active', 'cancel')
    this.clearLook()
    if (this.app.game) this.app.hud()
  }
  projector() {
    const { view, game: g } = this.app
    const flat = g.rules.m === 'classic',
      a = flat ? 0 : view.yaw
    const s = Math.sin(a),
      c = Math.cos(a),
      w = this.radar.clientWidth,
      h = this.radar.clientHeight
    const r = g.current.r
    const halfW = g.w / 2 - r,
      halfD = g.d / 2 - r
    const kx = (w / 2 - Math.min(43, w * 0.115)) / (Math.abs(c) * halfW + Math.abs(s) * halfD)
    const ky = (h / 2 - Math.min(32, h * 0.24)) / (Math.abs(s) * halfW + Math.abs(c) * halfD)
    const pos = (x, z) => [w / 2 + (x * c - z * s) * kx, h / 2 + (x * s + z * c) * ky]
    return { pos, w, h, kx, ky, s, c }
  }
  point(e) {
    const app = this.app,
      g = app.game
    const { x, y, width, height } = this.radar.getBoundingClientRect()
    const { kx, ky, s, c } = this.map
    const px = e.clientX - x,
      py = e.clientY - y
    this.out = px < -16 || px > width + 16 || py < -16 || py > height + 16
    this.pad.classList.toggle('cancel', this.out)
    const u = (px - this.offset.x - width / 2) / kx,
      v = (py - this.offset.y - height / 2) / ky
    g.aim(u * c + v * s, v * c - u * s)
    app.dirty = true
    app.hud()
  }
  draw() {
    const { game: g } = this.app
    const s = g.state
    const { w, h, kx, ky, pos } = this.drag != null ? this.map : this.projector()
    if (w < 2 || h < 2) return
    const can = this.radar
    const d = Math.min(2, devicePixelRatio || 1)
    if (can.width !== Math.round(w * d) || can.height !== Math.round(h * d)) {
      can.width = Math.round(w * d)
      can.height = Math.round(h * d)
    }
    const t = can.getContext('2d')
    t.setTransform(d, 0, 0, d, 0, 0)
    t.clearRect(0, 0, w, h)
    const puzzle = g.rules.puzzle,
      guess = g.rules.m === 'guess'
    const aim = g.predict(s.aimX, s.aimZ),
      r = g.current.r
    const [u, v] = pos(s.aimX, s.aimZ)
    this.knob.style.left = u + 'px'
    this.knob.style.top = v + 'px'
    this.knob.hidden = guess || !!this.app.align
    this.pad.classList.toggle('busy', !g.canPlay)
    t.lineWidth = 1
    if (!puzzle) {
      t.strokeStyle = '#fffff878'
      const q = Math.round(w / 16)
      t.beginPath()
      for (let j = w / 2 - q * 8; j < w; j += q) {
        t.moveTo(j, 0)
        t.lineTo(j, h)
      }
      for (let j = h / 2 - Math.ceil(h / 2 / q) * q; j < h; j += q) {
        t.moveTo(0, j)
        t.lineTo(w, j)
      }
      t.stroke()
    }
    for (const b of [...g.balls].sort((a, b) => a.y - b.y)) {
      const [x, y] = pos(b.x, b.z),
        rr = b.r * Math.min(kx, ky * 1.27) * 0.91
      t.globalAlpha = (puzzle ? 0.18 : 0.19) + 0.24 * Math.min(1, (b.y + b.r) / (g.h * 0.52))
      t.fillStyle = COLORS[b.l]
      t.strokeStyle = '#fffbd4'
      t.lineWidth = 1.15
      t.beginPath()
      t.arc(x, y, rr, 0, Math.PI * 2)
      t.fill()
      t.stroke()
      if (aim.match && b === aim.target && g.canPlay) {
        t.globalAlpha = 0.96
        t.strokeStyle = '#fff7bc'
        t.lineWidth = 2
        t.stroke()
      }
    }
    t.globalAlpha = 1
    if (puzzle) {
      t.fillStyle = '#fffee4'
      t.strokeStyle = '#08735555'
      t.lineWidth = 1
      const key = keyOf(s.aimX, s.aimZ, g, r)
      for (let i = 0; i < 24; i++) {
        const code = 'ABCDEF'[i % 6] + (1 + ((i / 6) | 0))
        const p = grid(code, g, r),
          [x, y] = pos(p.x, p.z)
        t.beginPath()
        t.arc(x, y, 3, 0, Math.PI * 2)
        t.fill()
        t.stroke()
        if (guess) {
          const index = s.choices.findIndex((entry) => entry.k === code)
          if (index === -1) continue
          t.save()
          t.fillStyle = ['#fc5d35', '#0d9473', '#745ce4'][index]
          t.beginPath()
          t.arc(x, y, 12, 0, Math.PI * 2)
          t.fill()
          t.font = '900 15px system-ui'
          t.fillStyle = 'white'
          t.textAlign = 'center'
          t.fillText('ABC'[index], x, y + 5)
          t.restore()
        } else if (code === key) {
          t.beginPath()
          t.arc(x, y, 14, 0, Math.PI * 2)
          t.stroke()
        }
      }
      if (!guess) {
        t.fillStyle = '#542f18'
        t.font = 'bold 12px system-ui'
        t.fillText(key, 26, 20)
      }
    }
  }
}
