import { $ } from './icons.js'
export class Sound {
  constructor(app) {
    this.app = app
  }
  start() {
    if (this.app.prefs.mute) return
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)()
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {}
  }
  tone(freq, end, duration, vol = 0.1, delay = 0, wave = 'sine') {
    const a = this.ctx
    if (!a || this.app.prefs.mute || document.hidden || this.app.skip) return
    const osc = a.createOscillator(),
      amp = a.createGain(),
      t = a.currentTime + delay
    osc.type = wave
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.exponentialRampToValueAtTime(vol, t + 0.008)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(amp)
    amp.connect(a.destination)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }
  play(k, n) {
    if (k === 'drop') this.tone(590, 201, 0.19, 0.055)
    if (k === 'hit') this.tone(190, 59, 0.16, 0.14)
    if (k === 'tap') this.tone(689, 760, 0.07, 0.045)
    if (k === 'danger') this.tone(330, 277, 0.22, 0.063)
    if (k === 'end')
      for (const [i, hz] of [659, 523, 392, 330].entries())
        this.tone(hz, hz * 0.95, 0.31, 0.065, i * 0.095)
    if (k === 'win')
      for (const [i, hz] of [523, 659, 784, 1047, 1319].entries())
        this.tone(hz, hz, 0.45, 0.095, i * 0.09)
    if (k === 'merge') {
      const hz = [523, 659, 784, 880, 1047, 1319, 1568][Math.min((n || 1) - 1, 6)]
      this.tone(hz * 0.55, hz, 0.15, 0.18)
      this.tone(hz, hz, 0.39, 0.112, 0.04)
      this.tone(hz * 2, hz * 2, 0.22, 0.031, 0.08)
    }
  }
}
export function burst(app, evt) {
  const area = $('#sparks'),
    p = app.view.project(evt)
  if (!isFinite(p.x + p.y)) return
  const { l, points, chain } = evt
  const text = document.createElement('span')
  const x = Math.max(52, Math.min(area.clientWidth - 52, p.x)),
    y = Math.max(50, Math.min(area.clientHeight - 15, p.y - 15))
  text.style.left = x + 'px'
  text.style.top = y + 'px'
  text.textContent = (l === 9 ? '黄金西瓜  ' : chain > 1 ? chain + ' 连击  ' : '') + '+' + points
  area.append(text)
  setTimeout(() => text.remove(), 1150)
  if (app.prefs.reduce) return
  for (let j = 0; j < (l >= 8 ? 42 : 14); j++) {
    const el = document.createElement('i')
    const a = j * 2.4,
      rad = 21 + Math.random() * (l >= 8 ? 150 : 63)
    el.style.left = p.x + 'px'
    el.style.top = p.y + 'px'
    el.style.setProperty('--x', Math.cos(a) * rad + 'px')
    el.style.setProperty('--y', Math.sin(a) * rad - 17 + 'px')
    el.style.setProperty('--c', ['#ffdb48', '#ffffe9', '#ff9169', '#fffccc', '#fffff4'][j % 5])
    if (j % 3) el.className = 'star'
    area.append(el)
    setTimeout(() => el.remove(), 730)
  }
  const el = $('.score')
  el.classList.remove('gain')
  requestAnimationFrame(() => el.classList.add('gain'))
}
