import { BoxGame, ready, loadLayouts, grid, keyOf, STEP } from './physics.js'
import data from './layouts.json'
import { loadArt, picture } from './art.js'
import { GameView } from './view.js'
import { Controls } from './controls.js'
import { Sound, burst } from './juice.js'
import { hydrate, $ } from './icons.js'
import { Sheet, notify, ico, btn } from './ui.js'
import { NAMES, SINGLE, FRUITS, POWERS, randomSeed, parseInvite } from './rules.js'
import { read, write, db, emptyTheme, prefs, checkSave } from './storage.js'
import { Menus } from './menus.js'
import './sheets.css'

class App {
  constructor(art, view) {
    this.view = view
    this.art = art
    this.prefs = prefs()
    this.theme = emptyTheme()
    this.remember = false
    this.records = read('records', {})
    this.photos = []
    this.sound = new Sound(this)
    this.sheet = new Sheet(this)
    this.menus = new Menus(this)
    this.controls = new Controls(this)
    this.lag = 0
    this.last = performance.now()
    this.lastDraw = 0
    this.stats = []
    this.dirty = true
    this.pending = []
    this.deferred = []
    this.alerted = false
    this.automatic = null
    this.guess = null
    this.temporary = Object.create(null)
    this.bind()
  }
  bind() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]')
      if (!b || b.disabled) return
      this.sound.start()
      this.sound.play('tap')
      this.act(b.dataset.act, b).catch((err) => {
        console.error(err)
        notify('这一步没有完成，请再试一次')
      })
    })
    const resize = () => {
      this.controls.cancel()
      if (!this.view.ar) this.view.resize()
      this.dirty = true
    }
    window.addEventListener('resize', resize)
    window.visualViewport?.addEventListener('resize', resize)
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) resize()
    })
    window.addEventListener('pagehide', () => this.suspend())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspend()
      else {
        this.last = performance.now()
        this.dirty = true
      }
    })
    $('#view').addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.suspend()
      notify('画面暂时中断，正在恢复…')
    })
    $('#view').addEventListener('webglcontextrestored', () => {
      resize()
      notify('画面已恢复')
    })
  }
  suspend() {
    this.controls.cancel()
    this.ar?.stop()
    if (!this.game.busy) this.persist()
    if (!this.modal && !this.game.over) this.menus.pause(true)
    this.sound.ctx?.suspend().catch(() => {})
  }
  async init() {
    if (read('remember', false)) {
      try {
        const stored = await db()
        if (stored) {
          this.theme = stored
          this.remember = true
          await this.refreshPhotos()
        }
      } catch {
        notify('本次未能读取主题，仍可用原版水果玩')
      }
    }
    this.opening = true
    this.free()
    this.opening = false
    try {
      const o = parseInvite(location.search)
      if (o) this.menus.preview(o, true)
    } catch {
      this.menus.invalid()
    }
    this.animate(performance.now())
    clearTimeout(window.slowTimer)
    $('#loading').hidden = true
  }
  applyPrefs() {
    const { view, prefs: p } = this
    document.body.dataset.theme = this.scene
    document.body.classList.toggle('reduced', p.reduce)
    document.body.classList.toggle('lefty', p.left)
    view.quality =
      p.quality === 'lite' ? 1 : Math.min(p.quality === 'fine' ? 2.6 : 2, devicePixelRatio || 1)
    view.colors(this.showPrivate ? this.photos : [])
    if (!view.ar) view.resize()
    this.dirty = true
  }
  get scene() {
    return this.game?.opts.theme || this.prefs.theme
  }
  get showPrivate() {
    return !this.prefs.hide && this.game?.rules.casual && !['duo', 'gift'].includes(this.game?.opts.mode)
  }
  async refreshPhotos() {
    this.photos = await Promise.all(this.theme.items.map((it) => (it?.img ? picture(it.img) : null)))
    if (this.game) {
      this.applyPrefs()
      this.hud()
    }
  }
  async rememberTheme() {
    try {
      if (this.remember) {
        await db('put', this.theme)
        if (!write('remember', true)) throw Error()
        this.tempTheme = false
      } else if (!this.tempTheme && read('remember')) {
        await db('delete')
        write('remember', null)
      }
      return true
    } catch {
      this.remember = false
      this.tempTheme = true
      notify('本地存储更新失败，新内容仅本次可用。可在主题与备份中导出。', 3800)
      return false
    }
  }
  store(key, obj) {
    if (!write(key, obj) && !this.alerted) {
      notify('当前可玩，但浏览器未能保存进度', 3500)
      this.alerted = true
    }
  }
  get slot() {
    const m = this.game.opts.mode
    if (this.copyGame) return 'copy'
    return SINGLE.includes(m) && m !== 'versus' ? 'play.' + m : null
  }
  get recordKey() {
    const o = this.game.opts
    return [o.mode, o.rule || '', o.date || '', o.layout || ''].join('.')
  }
  saved(slot) {
    const save = this.temporary[slot] || read(slot)
    try {
      if (!save) return null
      const clean = checkSave(save)
      const move = save.pending
      if (move?.kind === 'drop' && Number.isFinite(move.x) && Number.isFinite(move.z)) {
        clean.pending = { kind: 'drop', x: move.x, z: move.z }
      } else if (move?.kind === 'shake' || (move?.kind === 'align' && Number.isInteger(move.id))) {
        clean.pending = { kind: move.kind, id: move.id }
      }
      return clean
    } catch {
      return null
    }
  }
  // Journal the input against the last complete pose. Never serialize bouncing
  // bodies or award a second copy of a partial combo on a background reload.
  journal(pending) {
    const slot = this.slot
    if (!slot || this.autoDemo || !this.stable) return
    const record = { ...this.stable, pending }
    this.temporary[slot] = record
    this.store(slot, record)
  }
  persist() {
    const slot = this.slot
    if (!slot || this.game.busy || this.autoDemo) return
    const save = this.game.over ? null : this.game.save()
    this.temporary[slot] = save
    this.store(slot, save)
  }
  free() {
    const save = this.saved('play.free')
    this.start({ mode: 'free' }, save)
  }
  start(options, save = null, { demo = false, second = false, copy = false } = {}) {
    this.ar?.stop()
    this.controls.cancel()
    const opts = { ...options }
    if (!opts.seed && !opts.date && !opts.layout) opts.seed = randomSeed()
    if (save) Object.assign(opts, save.opts)
    this.game?.dispose()
    this.game = new BoxGame(opts, save, (k, d) => this.event(k, d))
    this.copyGame = copy
    this.demo = demo
    this.autoDemo = demo || opts.mode === 'replay'
    this.automatic = demo ? this.game.state.demo : opts.moves
    this.skip = false
    this.nextAuto = performance.now() + 760
    this.guess = null
    this.confirmAim = false
    this.align = null
    this.see = false
    this.beat = false
    this.pending = []
    this.deferred = []
    this.passed = false
    this.stable = null
    this.openedGift = false
    this.giftReady = false
    this.badFinish = false
    this.second = second
    if (!second) this.first = null
    this.view.reset()
    this.applyPrefs()
    this.sheet.hide()
    this.lag = 0
    this.menuEnd = false
    if (!this.autoDemo && !this.copyGame && this.slot && !save) this.persist()
    this.savedBest = this.records[this.recordKey] || 0
    this.hud()
    if (location.search && !this.opening)
      try {
        history.replaceState(null, '', location.pathname)
      } catch {}
    const move = save?.pending
    if (move?.kind === 'drop') this.launch(move.x, move.z)
    if (move?.kind === 'shake') this.shake()
    if (move?.kind === 'align') {
      const b = this.game.balls.find((ball) => ball.id === move.id)
      if (b) {
        this.stable = this.game.save()
        this.game.swapTarget(b)
      }
    }
  }
  input() {
    return (
      !this.modal &&
      this.game.canPlay &&
      !this.align &&
      !this.automatic &&
      !this.ar?.blocked &&
      this.game.opts.mode !== 'guess'
    )
  }
  launch(x, z) {
    const g = this.game
    if (!g.canPlay) return
    this.stable = g.save()
    if (g.drop(x, z)) {
      this.journal({ kind: 'drop', x: g.state.aimX, z: g.state.aimZ })
      this.confirmAim = false
      this.dirty = true
      this.controls.draw()
      this.hud()
    }
  }
  drop() {
    if (this.input()) this.launch()
  }
  undo() {
    const g = this.game
    if (!g.canUndo || g.busy || g.over) return
    g.undo()
    this.confirmAim = false
    this.stable = null
    this.dirty = true
    this.persist()
    this.hud()
    notify('已撤回上一步')
  }
  shake() {
    const g = this.game
    if (!g.canShake || g.busy || g.over) return
    this.stable = g.save()
    g.shake()
    this.confirmAim = false
    this.journal({ kind: 'shake' })
    this.dirty = true
    this.hud()
    notify('摇一摇，重新找空位')
  }
  event(k, d) {
    const g = this.game,
      s = g.state
    if (k === 'hit' || k === 'drop') this.sound.play(k)
    if (k === 'power') notify(POWERS[d.p] + '果发动了！')
    if (k === 'merge') {
      if (!this.skip) {
        this.sound.play(k, d.chain)
        burst(this, d)
      }
      if (this.showPrivate) {
        for (const l of new Set([d.source, d.l])) {
          const it = this.theme.items[l]
          if (it && !it.opened && !this.pending.includes(l)) this.pending.push(l)
        }
      }
      if (
        g.opts.mode === 'gift' &&
        !this.openedGift &&
        (g.opts.target === 'three' ? s.stars >= 3 : d.l === Number(g.opts.target) - 1)
      )
        this.giftReady = true
      if (d.l === 8 && !this.autoDemo) this.beat = true
      this.hud()
    }
    if (k === 'grow') notify('果箱扩容成功！')
    if (k === 'pass') {
      this.passed = true
      g.history = []
    }
    if (k === 'settled') {
      this.nextAuto = performance.now() + (this.skip ? 0 : 580)
      this.stable = null
      if (this.automatic && s.count * 2 >= this.automatic.length) {
        this.automatic = null
        this.skip = false
        if (g.opts.mode === 'finish' && !s.wait) notify('轮到你了，投出最后一颗')
      }
      if (g.opts.mode === 'finish' && s.count <= 2 && s.wait) this.badFinish = true
      if (this.pending.length) {
        for (const l of this.pending) this.theme.items[l].opened = true
        this.rememberTheme()
        if (this.prefs.cards) this.deferred.push({ type: 'card', items: this.pending.slice() })
        this.pending = []
      }
      if (this.giftReady) {
        this.giftReady = false
        this.openedGift = true
        this.deferred.push({ type: 'gift' })
      }
      if (s.surprise) {
        s.surprise = false
        if (g.rules.casual) this.deferred.push({ type: 'treat' })
        else notify('惊喜果送来一颗星')
      }
      if (this.beat) {
        this.beat = false
        this.sound.play('win')
        notify('合出西瓜了！继续冲击黄金西瓜', 3000)
      }
      this.persist()
      if (!g.over && !s.danger && !s.wait) this.flush()
    }
    if (k === 'end') {
      this.persist()
      this.controls.cancel()
      if (!this.autoDemo && g.opts.mode !== 'guess') {
        this.records[this.recordKey] = Math.max(s.score, this.savedBest)
        this.store('records', this.records)
      }
      this.ar?.stop()
      this.sound.play(d === 'fail' ? 'end' : 'win')
      this.deferEnd = performance.now() + 460
    }
    this.dirty = true
    if (k !== 'hit') this.hud()
  }
  flush() {
    if (this.modal) return
    if (this.deferred.length) {
      const a = this.deferred.shift()
      if (a.type === 'card') this.menus.workshop.card(a.items)
      if (a.type === 'gift') this.menus.giftCard()
      if (a.type === 'treat') this.menus.treat()
      return
    }
    if (this.passed) {
      this.passed = false
      this.menus.handoff()
    } else if (this.game.over && !this.menuEnd) {
      this.menuEnd = true
      this.menus.result()
    }
  }
  autoStep(t) {
    const g = this.game
    if (!this.automatic || !g.canPlay) return
    const code = this.automatic.slice(g.state.count * 2, g.state.count * 2 + 2)
    if (!code) return
    const point = grid(code, g, g.current.r)
    g.aim(point.x, point.z)
    if (this.skip || t >= this.nextAuto) this.launch(point.x, point.z)
  }
  alignStart() {
    const g = this.game
    if (!g.canPlay || !g.state.paper) return
    const b = g.balls.filter((b) => b.l < 8).sort((a, b) => b.y + b.z * 0.32 - (a.y + a.z * 0.32))[0]
    if (!b) return
    const a = this.view.yaw + 0.38,
      h = this.view.pitch
    const len = b.r * 3.6
    this.align = {
      b,
      x: b.x - Math.sin(a) * Math.cos(h) * len,
      y: b.y - Math.sin(h) * len,
      z: b.z - Math.cos(a) * Math.cos(h) * len,
      r: b.r,
    }
    this.dirty = true
    this.hud()
  }
  aligned() {
    const a = this.align
    if (!a) return false
    const b = this.view.project(a.b),
      p = this.view.project(a)
    return Math.hypot(b.x - p.x, b.y - p.y) < Math.max(9, this.view.height * 0.018)
  }
  shutter() {
    if (!this.aligned()) {
      notify('再挪一点，把光圈对准水果')
      return
    }
    const g = this.game
    this.stable = g.save()
    const target = this.align.b
    this.align = null
    if (g.swapTarget(target)) this.journal({ kind: 'align', id: target.id })
    this.dirty = true
    this.hud()
  }
  guessAt(pick) {
    const g = this.game
    if (g.opts.mode !== 'guess' || !g.canPlay || this.modal) return
    this.guess = pick
    const o = g.state.choices['ABC'.indexOf(pick)]
    const { x, z } = grid(o.k, g, g.current.r)
    g.aim(x, z)
    this.dirty = true
    this.hud()
  }
  confirmGuess() {
    if (this.guess && this.game.opts.mode === 'guess' && this.game.canPlay) {
      this.launch()
    }
  }

  hud() {
    const g = this.game
    if (!g) return
    $('#pad').classList.toggle('busy', !!g.busy)
    const s = g.state,
      m = g.opts.mode,
      rule = g.rules
    const next = s.queue[1]
    const score = $('#score')
    const count = String(s.score)
    if (score.textContent !== count) score.textContent = count
    score.style.fontSize = count.length > 5 ? '.68em' : ''
    const pic = $('#next img')
    const icon = (this.showPrivate && this.theme.items[next.l]?.img) || this.art[next.l].icon
    if (pic.getAttribute('src') !== icon) pic.src = icon
    pic.classList.toggle('photo', icon !== this.art[next.l].icon)
    pic.alt = FRUITS[next.l]
    $('#next span').textContent = next.p >= 0 ? POWERS[next.p] + '果' : '下一颗'
    const mode = $('#mode'),
      meter = $('#meter')
    mode.hidden = m === 'free' && !this.copyGame
    let label = this.copyGame ? '存档副本' : this.demo ? '示范路线' : NAMES[m]
    if (m === 'versus') label = '玩家' + (this.second ? '二' : '一')
    if (m === 'duo') label = '玩家' + (s.turn % 2 ? '二' : '一') + ' · ' + (10 - (s.count % 10)) + ' 投'
    if (m === 'gift')
      label = this.openedGift
        ? '纸条已开启'
        : g.opts.target === 'three'
          ? '合成 ' + Math.min(3, s.stars) + '/3'
          : '合出' + FRUITS[g.opts.target - 1]
    mode.textContent = label
    let extra = rule.cap
      ? s.count + ' / ' + rule.cap + ' 投'
      : rule.time
        ? '剩余 ' + Math.max(0, Math.ceil(rule.time - s.clock)) + ' 秒'
        : ''
    if (g.opts.score != null) extra = (extra ? extra + ' · ' : '') + '目标 ' + g.opts.score
    if (m === 'grow') extra = '扩容 ' + s.expand + '/4'
    if (s.freeze > 0) extra = '冰冻 ' + Math.ceil(s.freeze) + ' 秒'
    if (s.doubled) extra = '双倍分数 × ' + s.doubled
    meter.textContent = extra
    meter.hidden = !extra
    for (const [key, n, allow] of [
      ['undo', s.undos, g.canUndo],
      ['shake', s.shakes, g.canShake],
    ]) {
      const b = $('[data-act="' + key + '"]')
      b.hidden = !rule.casual
      b.disabled = !!g.busy || !allow || !!g.over || !!this.align
      b.querySelector('small').textContent = n
      b.setAttribute('aria-label', (key === 'undo' ? '撤回' : '摇匀') + '，剩余 ' + n + ' 次')
    }
    const danger = $('#danger')
    danger.hidden = !s.danger
    if (s.danger) {
      const sec = Math.ceil(s.danger)
      if (this.prevSec !== sec) this.sound.play('danger')
      this.prevSec = sec
      danger.textContent = '越线！' + sec + ' 秒' + (rule.casual && g.canShake ? ' · 点摇匀救场' : '')
    } else this.prevSec = null
    const hint = $('#hint')
    let action = 'guide',
      iconKey = 'hand',
      txt = s.count === 0 ? '滑动瞄准，松手落下' : '拖动果箱换视角'
    if (s.count && s.last > 0)
      txt = s.combo > 1 ? s.combo + ' 连击 · +' + s.last + ' 分' : '合成成功 · +' + s.last + ' 分'
    if (rule.puzzle) txt = '降到红线下 · 还剩 ' + Math.max(0, rule.cap - s.count) + ' 投'
    if (m === 'classic') txt = '左右滑动，松手落下'
    if (g.current.p >= 0) txt = POWERS[g.current.p] + '果 · 点击看效果'
    if (m === 'rescue' && s.count === 2 && !g.busy && s.moves.join('') === s.demo.slice(0, 4)) {
      action = 'finishInvite'
      iconKey = 'share'
      txt = '让好友接最后一投'
    }
    if (m === 'parallax' && s.paper && !g.busy) {
      action = 'align'
      iconKey = 'camera'
      txt = '借位合拍 · 剩 ' + s.paper + ' 次'
    }
    if (this.controls?.drag != null) {
      txt = this.controls.out
        ? '松手取消本次投放'
        : rule.puzzle
          ? keyOf(s.aimX, s.aimZ, g, g.current.r) + ' · 松手落下'
          : '松手落下，滑出取消'
      action = 'guide'
    }
    if (this.automatic) {
      txt = '观看投放 · 跳过动画'
      action = 'skip'
      iconKey = 'next'
    }
    if (g.busy && !this.automatic) txt = s.last ? '本投 +' + s.last + ' 分' : '水果滚动中…'
    if (s.wait) txt = '守住红线！'
    if (g.over) txt = '本局结束'
    if (m === 'guess' && g.canPlay) txt = '猜哪一投分数最高？'
    if (this.confirmAim && g.canPlay) {
      txt = '确认投放'
      iconKey = 'yes'
      action = 'confirm'
    }
    if (this.align) {
      txt = '拖动画面，让光圈与水果重合'
      action = 'noAlign'
    }
    if (this.ar?.blocked) {
      txt = this.ar.tip
      action = 'ar'
      iconKey = 'box'
    }
    const key = [action, iconKey, txt].join('|')
    if (hint.dataset.key !== key) {
      hint.dataset.key = key
      hint.dataset.act = action
      hint.innerHTML = ico(iconKey) + '<span>' + txt + '</span>'
    }
    const cover = $('#padCover')
    let buttons = ''
    if (this.align) buttons = btn('noAlign', '取消') + btn('shutter', '合拍', 'primary', 'camera')
    if (m === 'guess' && g.canPlay) {
      buttons = ['A', 'B', 'C']
        .map((letter) => btn('pick:' + letter, letter, this.guess === letter ? 'selected' : ''))
        .join('')
      if (this.guess) buttons += btn('guessNow', '揭晓', 'primary')
    }
    if (cover.dataset.key !== buttons) {
      cover.hidden = !buttons
      cover.innerHTML = buttons
      cover.dataset.key = buttons
    }
    cover.classList.toggle('picking', m === 'guess')
    $('#pad').classList.toggle('guessing', m === 'guess')
    const arButton = $('#ar'),
      arText = this.ar?.active ? '退出实景' : '桌面 AR'
    if (arButton.textContent !== arText) arButton.innerHTML = ico('box') + arText
    $('[data-act="resetCamera"]').hidden = !!this.view.ar
  }
  async act(action, btnEl) {
    const [key, arg] = action.split(':')
    if (key === 'resume') {
      this.sheet.hide()
      if (this.game.over) this.menuEnd = false
      this.flush()
      return
    }
    if (key === 'undo') return this.undo()
    if (key === 'shake') return this.shake()
    if (key === 'resetCamera') {
      this.view.reset()
      this.dirty = true
      return
    }
    if (key === 'free') {
      this.free()
      return
    }
    if (key === 'confirm') {
      this.drop()
      return
    }
    if (key === 'skip') {
      this.skip = true
      return
    }
    if (key === 'align') return this.alignStart()
    if (key === 'shutter') return this.shutter()
    if (key === 'noAlign') {
      this.align = null
      this.dirty = true
      this.hud()
      return
    }
    if (key === 'pick') return this.guessAt(arg)
    if (key === 'guessNow') return this.confirmGuess()
    if (key === 'ar') {
      if (this.ar?.active) {
        this.ar.stop()
        return
      }
      try {
        const { TableAR } = await import('./ar.js')
        this.ar ??= new TableAR(this)
        this.ar.intro()
      } catch (err) {
        console.warn(err)
        notify('无法加载实景模块，可继续普通游戏')
      }
      return
    }
    if (key.startsWith('xr')) return this.ar?.act(key)
    await this.menus.act(key, arg, btnEl)
  }
  recover() {
    if (!this.stable) return false
    const save = this.stable
    this.game.dispose()
    this.game = new BoxGame(save.opts, save, (k, d) => this.event(k, d))
    this.stable = null
    this.pending = []
    this.dirty = true
    this.automatic = null
    this.skip = false
    this.persist()
    this.hud()
    notify('刚才的投放出现异常，已恢复到投放前')
    return true
  }
  animate(t) {
    const dt = Math.min(0.15, Math.max(0, (t - this.last) / 1000))
    this.last = t
    const g = this.game
    const running = !this.modal && !document.hidden && !this.ar?.blocked
    if (running) {
      if (this.automatic && !g.over) this.autoStep(t)
      if (!g.over && (g.busy || g.state.danger || g.state.wait || g.state.freeze || g.rules.time)) {
        const prev =
          Math.ceil(g.state.clock) + '/' + Math.ceil(g.state.freeze) + '/' + Math.ceil(g.state.danger)
        this.lag += this.skip ? 2 : dt
        try {
          while (this.lag >= STEP && !g.over && !this.modal) {
            this.lag -= STEP
            g.tick()
          }
          if (
            g.busy &&
            g.balls.some(
              (b) =>
                !Number.isFinite(b.x + b.y + b.z) ||
                b.y < -1.5 ||
                Math.abs(b.x) > g.w / 2 + 2 ||
                Math.abs(b.z) > g.d / 2 + 2
            )
          )
            throw Error('Invalid rigid body position')
        } catch (e) {
          console.error(e)
          this.recover()
        }
        if (
          prev !==
          Math.ceil(g.state.clock) + '/' + Math.ceil(g.state.freeze) + '/' + Math.ceil(g.state.danger)
        )
          this.hud()
        this.dirty = true
      } else this.lag = 0
      if (g.over && !this.menuEnd && t >= this.deferEnd) this.flush()
    }
    const redraw =
      this.dirty || this.view.dirty || (running && !this.prefs.reduce && t - this.lastDraw > 65)
    if (redraw && !document.hidden) {
      if (!this.view.ar) {
        this.view.render(this.game, t / 1000, {
          theme: this.scene,
          reduce: this.prefs.reduce,
          see: this.see,
          parallax: this.align,
        })
      }
      if (this.dirty || this.align || this.view.ar) this.controls.draw()
      if (this.align) $('[data-act="shutter"]')?.classList.toggle('locked', !this.aligned())
      this.dirty = false
      this.lastDraw = t
    }
    if (running && g.busy && !this.view.ar && this.prefs.quality === 'auto') {
      this.stats.push(dt)
      if (this.stats.length >= 44) {
        const avg = this.stats.reduce((a, b) => a + b, 0) / this.stats.length
        this.stats = []
        if (avg > 0.029 && this.view.quality > 1) {
          this.view.quality = Math.max(1, this.view.quality * 0.8)
          this.view.resize()
        }
      }
    }
    requestAnimationFrame((time) => this.animate(time))
  }
}
async function init() {
  hydrate()
  const [art] = await Promise.all([loadArt(), ready])
  loadLayouts(data)
  let view
  try {
    view = new GameView($('#view'), art)
  } catch {
    const { FlatView } = await import('./flat.js')
    view = new FlatView($('#view'), art)
    notify('当前浏览器使用简化画面，仍可前后左右投放', 3500)
  }
  const app = new App(art, view)
  await app.init()
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})
  }
}
init().catch((e) => {
  console.error(e)
  clearTimeout(window.slowTimer)
  $('#loading').hidden = false
  $('#loadText').textContent = '果箱未能打开，请刷新或换个浏览器'
  $('#reload').hidden = false
})
