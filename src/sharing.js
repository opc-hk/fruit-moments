import { btn, row, para, tip, esc, $, pair, stack, notify, fmt } from './ui.js'
import { NAMES, invite, sharedModes, today, describe } from './rules.js'
import { saveFile } from './storage.js'
import { canvas, drawIcon, picture } from './art.js'
import { roundPath } from './canvas.js'
import room from '../assets/room.webp'
export class Sharing {
  constructor(app, menu) {
    this.a = app
    this.m = menu
    this.serial = 0
  }
  options() {
    const { a, m } = this,
      g = a.game,
      s = g.state,
      o = g.opts
    const valid = sharedModes.includes(o.mode)
    let list = ''
    if (valid) list += row('shareSame', '邀请好友玩同一道题', NAMES[o.mode], 'flag')
    if (o.mode === 'free' || ['custom', 'beat', 'ring'].includes(o.mode))
      list += row('shareBeat', '破我的纪录', '相同开局，目标 ' + fmt(s.score) + ' 分', 'trophy')
    if (o.mode === 'rescue' && s.count === 2 && s.demo.startsWith(s.moves.join('')))
      list += row('finishInvite', '让好友接最后一投', '已经验证存在解法', 'play')
    if (g.rules.puzzle && o.date && s.moves.length === 3)
      list += row('shareReplay', '回放我的三投', s.moves.join(' → '), 'play')
    list +=
      row('shareDaily', '今日三投救场', '发送今天的精选题', 'flag') +
      row('shareHome', '保存战绩图', '让朋友从自由局开始', 'photos') +
      row('gift', '送一份祝福', '合成后解锁一张纸条', 'gift')
    m.page(
      'share',
      '分享果箱',
      stack(list) +
        tip('仅分享公开玩法和参考成绩。不会发送私人照片、寄语或相机画面。好友的分数需要手动发回。'),
      m.home
    )
  }
  async show(o, back = 'share', includeScore = true) {
    const { a, m } = this
    const id = ++this.serial
    this.url = o ? invite(location.href, o) : location.href.split(/[?#]/)[0]
    this.caption = o ? NAMES[o.mode] : '果然是你'
    this.text =
      (o ? describe(o) : '来玩一局，看看谁先合出西瓜！') +
      (o?.score != null ? ' 我的目标是 ' + o.score + ' 分。' : '')
    const sharable = !!navigator.share
    m.page(
      'poster',
      o?.mode === 'gift' ? '祝福链接' : '发给好友',
      '<div id="posterSlot"><p>正在生成二维码…</p></div>' +
        '<input id="url" class="url" value="' +
        esc(this.url) +
        '" aria-label="游戏链接" readonly>' +
        btn('shareCopy', '复制链接', 'primary', 'copy') +
        pair(
          sharable ? btn('shareSystem', '系统分享', 'leaf', 'share') : '',
          btn('shareSave', '保存图片', 'secondary', 'down')
        ) +
        tip('也可以长按图片保存。链接和图片不含私人照片、昵称或相机画面。'),
      back
    )
    $('#url').onclick = (e) => e.target.select()
    const slot = $('#posterSlot')
    try {
      const img = await this.poster(o, includeScore)
      if (this.serial !== id || !slot.isConnected) return
      this.image = img
      slot.innerHTML = '<img class="poster" src="' + img + '" alt="带游戏二维码的分享图">'
    } catch (e) {
      console.warn(e)
      if (slot.isConnected) {
        slot.innerHTML = para('暂时无法生成二维码，仍可复制链接。')
        $('[data-act="shareSave"]').hidden = true
      }
    }
  }
  async poster(o, score) {
    const { a } = this,
      s = a.game.state
    const [qr, bg] = await Promise.all([import('qrcode'), picture(room)])
    const code = canvas(240)
    await qr.default.toCanvas(code, this.url, {
      margin: 3,
      width: 245,
      errorCorrectionLevel: 'M',
      color: { dark: '#173f31', light: '#ffffff' },
    })
    const c = canvas(800, 1030),
      t = c.getContext('2d')
    const box = (x, y, w, h, r, color) => {
      t.fillStyle = color
      roundPath(t, x, y, w, h, r)
      t.fill()
    }
    const text = (label, x, y, size, color, max = 700, align = 'center') => {
      t.font = '900 ' + size + 'px "PingFang SC",sans-serif'
      t.fillStyle = color
      t.textAlign = align
      t.fillText(label, x, y, max)
    }
    const w = (bg.width / bg.height) * 1030
    t.drawImage(bg, (800 - w) / 2, 0, w, 1030)
    box(0, 0, 800, 1030, 0, '#4e2a1e3b')
    box(40, 42, 720, 946, 52, '#fff3d7')
    t.save()
    t.shadowColor = '#84320e40'
    t.shadowOffsetY = 8
    t.shadowBlur = 5
    t.drawImage($('.logo'), 185, 73, 430, 144)
    drawIcon(t, a.art, 6, 167, 369, 96)
    drawIcon(t, a.art, 5, 636, 367, 98)
    drawIcon(t, a.art, 8, 400, 358, 147)
    drawIcon(t, a.art, 1, 247, 455, 61)
    drawIcon(t, a.art, 2, 564, 437, 69)
    t.restore()
    text(this.caption, 400, 592, 58, '#602e17')
    const phrase =
      o?.mode === 'gift'
        ? '合成水果，解锁我的祝福'
        : o?.score != null
          ? '等你来挑战 ' + fmt(o.score) + ' 分'
          : score
            ? '得分 ' + fmt(s.score) + '　最高连击 ' + s.max
            : '同一颗水果，换你来试试'
    text(phrase, 400, 663, 39, '#e05523', 640)
    box(71, 711, 658, 245, 26, '#ffffff')
    text('扫码打开果箱', 102, 800, 39, '#087757', 340, 'left')
    text(o?.date ? '题目日期  ' + o.date : '滑动瞄准，松手落下', 105, 862, 28, '#81512d', 346, 'left')
    t.drawImage(code, 478, 711)
    return c.toDataURL('image/png')
  }
  async act(k) {
    const { a, m } = this,
      g = a.game
    if (k === 'shareSame') return this.show(g.opts)
    if (k === 'shareHome') return this.show(null)
    if (k === 'shareDaily') return this.show({ mode: 'rescue', date: today() }, 'share', false)
    if (k === 'shareBeat')
      return this.show({
        mode: 'beat',
        seed: g.state.seed,
        rule: g.opts.rule || 'std',
        score: g.state.score,
        theme: a.scene,
      })
    if (k === 'shareCopy') {
      let copied = false
      try {
        await navigator.clipboard.writeText(this.url)
        copied = true
      } catch {
        const field = $('#url')
        field.focus()
        field.select()
        field.setSelectionRange(0, this.url.length)
        try {
          copied = document.execCommand('copy')
        } catch {}
      }
      notify(copied ? '链接已复制，可以发给朋友了' : '长按选中的链接进行复制')
    }
    if (k === 'shareSave') {
      if ($('#posterSlot img')) saveFile(this.image, 'fruit-challenge.png')
      else notify('图片还在准备中')
    }
    if (k === 'shareSystem') {
      try {
        await navigator.share({ title: '果然是你 · ' + this.caption, text: this.text, url: this.url })
      } catch (e) {
        if (e.name !== 'AbortError') notify('此处无法调用系统分享，可直接复制链接')
      }
    }
  }
}
