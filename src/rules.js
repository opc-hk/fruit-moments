export const FRUITS = ['樱桃', '蓝莓', '草莓', '紫李', '柠檬', '橘子', '蜜桃', '蜜瓜', '西瓜']
export const R = [1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4]
export const COLORS = [
  '#e9364d',
  '#7475ec',
  '#ff5169',
  '#ad53c9',
  '#ffd538',
  '#ff8b16',
  '#ff9b96',
  '#b0d65a',
  '#35b656',
]
export const POWERS = ['彩虹', '炸弹', '磁铁', '冰冻', '双倍', '惊喜']
export const SCENES = {
  room: '午后客厅',
  sea: '海边果铺',
  ocean: '海底水族箱',
  space: '星际漫游',
  neon: '霓虹夜市',
  wood: '森林小屋',
  gold: '黄金果箱',
}
export const NAMES = {
  free: '自由合成',
  classic: '单层练习',
  tiny: '极限小箱',
  grow: '休闲扩容',
  magic: '魔法果园',
  duo: '同机接力',
  versus: '双人对决',
  parallax: '借位合拍',
  rescue: '三投救场',
  one: '一投绝杀',
  guess: '猜猜连击',
  beat: '破我的纪录',
  ring: '好友擂台',
  custom: '自定义挑战',
  crisis: '西瓜危机',
  gift: '惊喜纸条',
  finish: '接最后一投',
  replay: '三投回放',
  weekly: '每日变奏',
}
export const NOTES = {
  520: '你一出现，连今天的水果都变甜了。',
  100: '祝你生日快乐，心愿一个个实现！',
  66: '今天也辛苦啦，送你一箱好心情。',
  88: '愿我们下一次见面，刚好是个大晴天。',
  99: '友谊就像连击，好事总会接着发生。',
}
export const SINGLE = ['free', 'classic', 'tiny', 'grow', 'magic', 'duo', 'versus', 'parallax']
export const SHORT = ['rescue', 'one', 'finish', 'replay', 'guess']
export const sharedModes = [
  'rescue',
  'one',
  'guess',
  'beat',
  'ring',
  'custom',
  'crisis',
  'gift',
  'finish',
  'replay',
  'weekly',
]
export const rank = (s) =>
  ['水果萌新', '水果达人', '合成高手', '西瓜大师', '水果之王', '传说级果农'][
    [1000, 3000, 6000, 10000, 20000].filter((n) => s >= n).length
  ]
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
export const copy = (x) => JSON.parse(JSON.stringify(x))
export const owns = (o, key) => Object.prototype.hasOwnProperty.call(o, key)
export const today = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10).replaceAll('-', '')
export const randomSeed = () => Math.floor(Math.random() * 2147483646) + 1
export const dailyNames = [
  '黄金西瓜',
  '双倍重力',
  '樱桃派对',
  '极限小箱',
  '大小奇遇',
  '连击之夜',
  '黄金西瓜',
]
const base = { box: 1, g: 1, pool: 0, cap: 0, time: 0, tool: 0 }
export function decodeRule(id) {
  if (!id || id === 'std') return { ...base }
  if (id === 'r07') return { ...base, box: 0, g: 2, cap: 10 }
  if (!/^x[012][012][0123][0-5][01]$/.test(id)) throw Error('不支持的玩法组合')
  const [, b, g, p, c, t] = id
  return {
    box: +b,
    g: [0.5, 1, 2][g],
    pool: +p,
    cap: [0, 10, 20, 50, 0, 0][c],
    time: [0, 0, 0, 0, 30, 60][c],
    tool: +t,
  }
}
export const inDay = (d) =>
  /^\d{8}$/.test(d) &&
  !Number.isNaN(Date.parse(d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6))) &&
  new Date(d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6))
    .toISOString()
    .slice(0, 10)
    .replaceAll('-', '') === d &&
  d >= '20260101' &&
  d <= today()
export function parseInvite(q) {
  const p = new URLSearchParams(q)
  if (!p.has('mode')) return null
  const unique = [
    'mode',
    'date',
    'v',
    'seed',
    'layout',
    'rule',
    'score',
    'target',
    'message',
    'theme',
    'pick',
    'moves',
  ]
  const m = p.get('mode'),
    o = { mode: m }
  const check = (x) => {
    if (!x) throw Error('挑战信息不完整，或版本不匹配')
  }
  check(sharedModes.includes(m) && p.get('v') === '1' && unique.every((k) => p.getAll(k).length <= 1))
  if (['rescue', 'finish', 'replay', 'weekly'].includes(m)) {
    o.date = p.get('date')
    check(inDay(o.date))
  }
  if (m === 'finish' || m === 'replay') {
    o.moves = p.get('moves')
    check((m === 'finish' ? /^([A-F][1-4]){2}$/ : /^([A-F][1-4]){3}$/).test(o.moves))
  }
  if (['guess', 'one', 'crisis'].includes(m)) {
    check(/^[1-9]\d?$/.test(p.get('layout')))
    o.layout = +p.get('layout')
  }
  if (m === 'guess' && p.has('pick')) {
    o.pick = p.get('pick')
    check(/^[ABC]$/.test(o.pick))
  }
  if (m === 'gift') {
    o.target = p.get('target')
    o.message = p.get('message')
    check(/^[2-9]$|^three$/.test(o.target) && owns(NOTES, o.message))
  }
  if (['beat', 'ring', 'custom'].includes(m)) {
    o.rule = p.get('rule')
    check(o.rule)
    decodeRule(o.rule)
    check(/^[1-9]\d{0,9}$/.test(p.get('seed')) && Number(p.get('seed')) < 4294967296)
    o.seed = Number(p.get('seed'))
    if (m !== 'custom') {
      check(/^\d{1,12}$/.test(p.get('score')))
      o.score = Number(p.get('score'))
    }
  }
  if (owns(SCENES, p.get('theme'))) o.theme = p.get('theme')
  return o
}
export function invite(baseUrl, o) {
  const u = new URL(baseUrl)
  u.search = ''
  u.hash = ''
  const p = new URLSearchParams({ mode: o.mode, v: '1' })
  for (const k of [
    'date',
    'layout',
    'pick',
    'seed',
    'rule',
    'score',
    'target',
    'message',
    'moves',
    'theme',
  ])
    if (o[k] != null) p.set(k, o[k])
  const clean = parseInvite(p)
  if (!clean) throw Error('无效玩法')
  u.search = new URLSearchParams({ v: '1', ...clean }).toString()
  if (u.href.length > 200) throw Error('链接过长，试试分享战绩图')
  return u.href
}
export function settings(o) {
  const m = o.mode
  const puzzle = SHORT.includes(m)
  const rule = decodeRule(o.rule)
  let day = -1
  if (m === 'weekly') {
    const d = o.date
    day = new Date(d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6)).getUTCDay()
    if (day === 1) rule.g = 2
    if (day === 2) rule.pool = 1
    if (day === 3) rule.box = 0
    if (day === 0 || day === 6) rule.tool = 1
    rule.cap = 30
  }
  if (m === 'tiny') rule.box = 0
  if (m === 'grow') rule.box = 2
  if (m === 'magic') rule.tool = 1
  if (m === 'versus') rule.cap = 10
  if (m === 'crisis') rule.cap = 30
  if (puzzle) rule.cap = ['one', 'guess'].includes(m) ? 1 : 3
  const [w, h, d] = [
    [12, 16, 8],
    [16, 20, 12],
    [16, 24, 12],
  ][rule.box]
  return {
    ...rule,
    w,
    h,
    d,
    day,
    puzzle,
    casual: (SINGLE.includes(m) && m !== 'versus') || m === 'gift',
    m,
  }
}
export function describe(o) {
  const r = settings(o),
    m = o.mode
  if (m === 'guess') return '猜哪一投得分最高，选好后看水果落下。'
  if (m === 'finish') return '看看前两投，然后接手最后一投，让整箱回到红线下。'
  if (m === 'replay') return '重播好友的三次投放，也可以自己重试这一箱。'
  if (r.puzzle) return (m === 'one' ? '只有一投' : '最多三投') + '，让所有水果降到红线下并保持一秒。'
  if (m === 'crisis') return '从半满的箱子出发，用 30 投合出西瓜。'
  if (m === 'gift')
    return (
      (o.target === 'three' ? '完成三次合成' : '合出' + FRUITS[o.target - 1]) +
      '，打开一张藏在水果里的纸条。'
    )
  if (m === 'weekly') return dailyNames[r.day] + ' · 30 投，试试今天能拿几分。'
  if (m === 'duo') return '两个人共用一个果箱，每十投轮换一次。'
  if (m === 'versus') return '两人轮流玩相同的十投，最后一起揭晓分数。'
  if (m === 'parallax') return '投放合成后，点「合拍」让前后两颗水果在镜头里重叠。'
  if (m === 'magic') return '每五投遇见一颗魔法果，它会改变整局走势。'
  if (m === 'grow') return '挑战 1,000 分，让果箱展开，继续合成。'
  if (m === 'classic') return '所有水果排在一层，左右瞄准即可。'
  if (m === 'free') return '把相同水果碰在一起，看看能合出多大的西瓜。'
  return [
    ['小箱', '标准箱', '大箱'][r.box],
    r.g + ' 倍重力',
    ['混合', '只掉樱桃', '只掉蓝莓', '浆果组合'][r.pool],
    r.cap ? r.cap + ' 投' : r.time ? r.time + ' 秒' : '不限投数',
    r.tool ? '含道具' : '无道具',
  ].join(' · ')
}
