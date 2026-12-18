import { R, SCENES, SINGLE, settings, owns } from './rules.js'
import { canvas, picture } from './canvas.js'
const prefix = 'fruit-moments.v1.'
export const read = (k, fallback = null) => {
  try {
    return JSON.parse(localStorage.getItem(prefix + k)) ?? fallback
  } catch {
    return fallback
  }
}
export function write(k, val) {
  try {
    if (val == null) localStorage.removeItem(prefix + k)
    else localStorage.setItem(prefix + k, JSON.stringify(val))
    return true
  } catch {
    return false
  }
}
export function db(op = 'get', val) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('fruit-moments-1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('local')
    req.onerror = req.onblocked = () => reject(Error('无法打开照片存储，仅本次可用'))
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('local', op === 'get' ? 'readonly' : 'readwrite')
      const tab = tx.objectStore('local')
      const r = op === 'put' ? tab.put(val, 'theme') : tab[op]('theme')
      tx.oncomplete = () => {
        db.close()
        resolve(r.result)
      }
      tx.onerror = tx.onabort = () => {
        db.close()
        reject(Error('本地存储空间不足，主题仅本次可用'))
      }
    }
  })
}
export const defaults = () => ({
  mute: false,
  reduce: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  confirm: false,
  left: false,
  cards: true,
  hide: false,
  quality: 'auto',
  theme: 'room',
})
export const emptyTheme = () => ({ title: '我的水果盒', items: Array(9).fill(null) })
export function saveFile(file, name) {
  const el = document.createElement('a')
  const isBlob = file instanceof Blob
  el.href = isBlob ? URL.createObjectURL(file) : file
  el.download = name
  document.body.append(el)
  el.click()
  el.remove()
  if (isBlob) setTimeout(() => URL.revokeObjectURL(el.href), 30000)
}
export function jsonFile(kind, data) {
  const content = JSON.stringify({ app: 'fruit-moments', version: 1, kind, data })
  saveFile(new Blob([content], { type: 'application/json' }), 'fruit-' + kind + '.json')
}
const check = (ok) => {
  if (!ok) throw Error('文件内容不完整或版本不兼容')
}
const num = (n, a, b) => Number.isFinite(n) && a <= n && n <= b
const int = (n, a, b) => Number.isInteger(n) && num(n, a, b)
const validStr = (v, max) => typeof v === 'string' && v.length <= max
export async function safeTheme(data) {
  check(data && validStr(data.title, 30) && Array.isArray(data.items) && data.items.length === 9)
  const theme = { title: data.title.trim() || '我的水果盒', items: [] }
  for (const item of data.items) {
    if (item == null) {
      theme.items.push(null)
      continue
    }
    check(validStr(item.name, 20) && validStr(item.note, 120))
    const it = { name: item.name, note: item.note, opened: !!item.opened }
    if (item.img) {
      const u = item.img
      check(validStr(u, 700000) && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(u))
      check(isPhotoJpeg(u))
      const im = await picture(u)
      check(im.width === 512 && im.height === 512)
      const out = canvas(512)
      out.getContext('2d').drawImage(im, 0, 0)
      it.img = out.toDataURL('image/jpeg', 0.9)
    }
    theme.items.push(it)
  }
  return theme
}
// Check JPEG dimensions before decoding an imported theme. Only accept our square crops.
function isPhotoJpeg(uri) {
  const b = atob(uri.slice(uri.indexOf(',') + 1))
  const n = (i) => b.charCodeAt(i)
  const word = (i) => n(i) * 256 + n(i + 1)
  let i = 2
  while (i + 9 < b.length && n(i) === 255) {
    const marker = n(i + 1)
    if ([192, 193, 194].includes(marker)) return word(i + 5) === 512 && word(i + 7) === 512
    const size = word(i + 2)
    if (size < 2) return false
    i += 2 + size
  }
  return false
}
export function checkSave(save, history = true) {
  check(save && save.version === 1 && SINGLE.includes(save.opts?.mode) && save.opts.mode !== 'versus')
  const s = save.state,
    rules = settings({ mode: save.opts.mode })
  check(s && Array.isArray(save.balls) && save.balls.length < 520)
  const state = {}
  const ranges = {
    id: 1e8,
    seed: 4294967295,
    n: 1e8,
    score: 1e12,
    count: 1e7,
    max: 500,
    steps: 1e8,
    undos: 3,
    shakes: 1,
    paper: 2,
    deadline: 0,
    doubled: 4,
    expand: 4,
    last: 1e9,
    combo: 500,
    gold: 1e7,
    stars: 1e9,
    top: 9,
    used: 1e7,
    turn: 1e7,
    stage: 1e7,
  }
  for (const [k, max] of Object.entries(ranges)) {
    check(int(s[k], 0, max))
    state[k] = s[k]
  }
  const grow = rules.m === 'grow'
  check(grow || s.expand === 0)
  check(
    s.width === rules.w + (s.expand >= 2 ? 4 : 0) &&
      s.height === rules.h + (s.expand >= 3 ? 6 : s.expand ? 2 : 0)
  )
  Object.assign(state, {
    width: s.width,
    height: s.height,
    firstWon: !!s.firstWon,
    surprise: !!s.surprise,
    wait: 0,
    clock: 0,
    moves: [],
  })
  for (const [k, min, max] of [
    ['peak', 0, 50],
    ['danger', 0, 3],
    ['freeze', 0, 10],
    ['aimX', -10, 10],
    ['aimZ', -6, 6],
  ]) {
    check(num(s[k], min, max))
    state[k] = s[k]
  }
  check(Array.isArray(s.bag) && s.bag.length <= 8 && s.bag.every((n) => int(n, 0, 3)))
  state.bag = s.bag.slice()
  check(Array.isArray(s.queue) && s.queue.length === 2)
  state.queue = s.queue.map(({ l, r, p }) => {
    check(int(l, 0, 3) && r === R[l] && int(p, -1, rules.tool ? 5 : -1))
    return { l, r, p }
  })
  const ids = new Set()
  const balls = save.balls.map(({ l, r, x, y, z, id }) => {
    check(int(l, 0, 8) && r === R[l] && int(id, 1, state.id) && !ids.has(id))
    ids.add(id)
    check(
      num(x, -s.width / 2 + r - 0.3, s.width / 2 - r + 0.3) &&
        num(z, -rules.d / 2 + r - 0.3, rules.d / 2 - r + 0.3) &&
        num(y, r - 0.3, s.height + 10)
    )
    return { l, r, x, y, z, id }
  })
  const result = {
    version: 1,
    opts: { mode: save.opts.mode, seed: state.seed },
    state,
    balls,
    history: [],
  }
  if (history && Array.isArray(save.history) && save.history.length <= 3) {
    result.history = save.history.map((a) => {
      const older = checkSave(a, false)
      check(older.opts.mode === result.opts.mode && older.state.seed === state.seed)
      return older
    })
  }
  return result
}
export async function importFile(file) {
  if (!file || file.size > 6000000) throw Error('请选择本游戏导出的文件，最大 6 MB')
  let packet
  try {
    packet = JSON.parse(await file.text())
  } catch {
    throw Error('无法读取文件，请选择 JSON 备份')
  }
  check(packet?.app === 'fruit-moments' && packet.version === 1)
  const { kind, data } = packet
  if (kind === 'theme') return { kind, data: await safeTheme(data) }
  if (kind === 'save' || kind === 'relay') return { kind, data: checkSave(data, false) }
  throw Error('未识别的文件类型')
}
export function prefs() {
  const raw = read('prefs', {}),
    p = defaults()
  for (const key in p) if (typeof raw[key] === 'boolean' && typeof p[key] === 'boolean') p[key] = raw[key]
  if (owns(SCENES, raw.theme)) p.theme = raw.theme
  if (['auto', 'fine', 'lite'].includes(raw.quality)) p.quality = raw.quality
  return p
}
