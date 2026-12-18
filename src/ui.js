import { $, $$, ico, escapeText as esc } from './icons.js'
export { esc, ico, $, $$ }
export const btn = (action, text, kind = 'secondary', icon = '') =>
  '<button class="' + kind + '" data-act="' + action + '">' + (icon ? ico(icon) : '') + text + '</button>'
export const row = (action, title, note = '', icon = 'star') =>
  '<button class="row" data-act="' +
  action +
  '"><span class="symbol">' +
  ico(icon) +
  '</span><span><b>' +
  title +
  '</b>' +
  (note ? '<small>' + note + '</small>' : '') +
  '</span>' +
  ico('next') +
  '</button>'
export const pair = (a, b) => '<div class="pair">' + a + b + '</div>'
export const para = (s) => '<p>' + s + '</p>'
export const tip = (s) => '<p class="tip">' + s + '</p>'
export const title = (s) => '<h3>' + s + '</h3>'
export const stack = (s) => '<div class="menu">' + s + '</div>'
export const choice = (key, name, arr, sel = 0) =>
  '<label class="field">' +
  name +
  '<select id="' +
  key +
  '">' +
  arr
    .map(
      (e, i) => '<option value="' + i + '"' + (i == sel ? ' selected' : '') + '>' + esc(e) + '</option>'
    )
    .join('') +
  '</select></label>'
export const toggle = (key, text, checked, info = '') =>
  '<label class="switch"><span>' +
  text +
  (info ? '<small>' + info + '</small>' : '') +
  '</span><input type="checkbox" id="' +
  key +
  '" ' +
  (checked ? 'checked' : '') +
  '></label>'
export const fmt = (n) => Number(n).toLocaleString('en-US')
export function notify(msg, time = 2300) {
  clearTimeout(notify.timer)
  const el = $('#note')
  el.textContent = msg
  el.hidden = false
  notify.timer = setTimeout(() => (el.hidden = true), time)
}
export class Sheet {
  constructor(app) {
    this.app = app
    const shade = (this.shade = $('#shade')),
      page = (this.page = $('#page'))
    shade.onclick = (e) => {
      if (e.target === shade && this.close) this.app.act(this.close)
    }
    document.addEventListener('keydown', (e) => {
      if (shade.hidden) return
      if (e.key === 'Escape' && this.close) {
        e.preventDefault()
        app.act(this.close)
      }
      if (e.key === 'Tab') {
        const list = [
          ...page.querySelectorAll(
            'button:not(:disabled),input:not([type=hidden]),textarea,select,a[href]'
          ),
        ].filter((el) => el.offsetParent)
        if (!list.length) return
        const first = list[0],
          last = list[list.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    })
  }
  open(name, heading, body, close = 'resume', kind = '') {
    const { app, page, shade } = this
    if (!app.modal) this.previous = document.activeElement
    app.modal = name
    this.close = close
    app.controls?.cancel()
    app.confirmAim = false
    app.align = null
    if (app.game) app.game.pause = true
    $('#game').inert = true
    const back = close
      ? '<button class="dismiss" aria-label="' +
        (close === 'resume' ? '关闭' : '返回') +
        '" data-act="' +
        close +
        '">' +
        ico(close === 'resume' || close === 'free' ? 'close' : 'back') +
        '</button>'
      : ''
    page.className = kind
    page.innerHTML =
      '<div class="bar"><h2 id="heading">' +
      heading +
      '</h2>' +
      back +
      '</div><div class="sheetbody">' +
      body +
      '</div>'
    page.scrollTop = 0
    shade.hidden = false
    page.focus({ preventScroll: true })
  }
  hide() {
    const { app, page, shade } = this
    shade.hidden = true
    page.replaceChildren()
    app.modal = ''
    $('#game').inert = false
    if (app.game) app.game.pause = false
    if (this.previous?.isConnected && this.previous !== document.body)
      this.previous.focus({ preventScroll: true })
    this.previous = null
    app.last = performance.now()
    app.dirty = true
    app.hud()
  }
}
