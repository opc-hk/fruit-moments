import {
  NAMES,
  FRUITS,
  SCENES,
  NOTES,
  POWERS,
  SINGLE,
  SHORT,
  dailyNames,
  describe,
  settings,
  today,
  rank,
  randomSeed,
} from './rules.js'
import {
  btn,
  row,
  stack,
  tip,
  title,
  para,
  pair,
  esc,
  ico,
  fmt,
  toggle,
  choice,
  notify,
  $,
} from './ui.js'
import { read, write, jsonFile, importFile } from './storage.js'
import { Workshop } from './workshop.js'
import { Sharing } from './sharing.js'
import { BoxGame } from './physics.js'
import layouts from './layouts.json'
const sceneKeys = Object.keys(SCENES)
const layoutFor = () => 1 + Math.floor(Math.random() * layouts.puzzles.length)
const dayLabel = (d) => d.slice(4, 6) + ' 月 ' + d.slice(6, 8) + ' 日'
const play = (action = 'resume', txt = '继续游戏') => btn(action, txt, 'primary', 'play')
const challenge = (action = 'share', txt = '分享挑战') => btn(action, txt, 'secondary', 'share')
const powerNotes = [
  '碰到普通水果就和它一起升级',
  '清掉附近四级以下的小果',
  '把附近的同级水果吸过来',
  '暂停越线倒计时 9 秒',
  '本投和接下来的三投得分翻倍',
  '落稳后揭开一张小惊喜',
]
const ruleText = {
  free: '立体果箱，轻松冲高分',
  classic: '只管左右，单层练准头',
  tiny: '前后空间更紧凑',
  grow: '每到一个里程碑，果箱就长大',
  magic: '彩虹、磁铁等六种魔法果',
  parallax: '变换视角，拍出一颗升级果',
  duo: '共用一个果箱，十投换人',
  versus: '每人十投，相同开局比成绩',
}
export class Menus {
  constructor(app) {
    this.a = app
    this.workshop = new Workshop(app, this)
    this.sharing = new Sharing(app, this)
  }
  page(...args) {
    this.a.sheet.open(...args)
  }
  get g() {
    return this.a.game
  }
  get home() {
    return this.g.over ? 'result' : 'resume'
  }
  fruit(l, size = 46, custom = false) {
    const url = (custom && this.a.theme.items[l]?.img) || this.a.art[l]?.icon
    return (
      '<img alt="' +
      FRUITS[l] +
      '" class="fruiticon" style="width:' +
      size +
      'px;height:' +
      size +
      'px" src="' +
      url +
      '">'
    )
  }
  numbers(items) {
    return (
      '<div class="numbers">' +
      items.map(([k, v]) => '<div><b>' + v + '</b><small>' + k + '</small></div>').join('') +
      '</div>'
    )
  }
  pause(back = false) {
    const g = this.g,
      a = this.a
    if (g.over) return this.result()
    this.page(
      'pause',
      back ? '已为你暂停' : '游戏暂停',
      tip(NAMES[g.opts.mode] + '　·　第 ' + (g.state.count + 1) + ' 投') +
        play() +
        pair(
          btn('restart', '重新开始', 'secondary', 'swap'),
          btn('settings', '游戏设置', 'secondary', 'sound')
        ) +
        stack(
          row('objective', '本局怎么玩', describe(g.opts), 'info') +
            row('scenes', '更换场景', SCENES[a.scene], 'star') +
            row('share', '邀请好友', '复制挑战链接或保存战绩图', 'share') +
            row('files', '存档与接力', '本地备份、继续副本、手动传递', 'down')
        ) +
        pair(
          btn('modes', '切换玩法'),
          g.opts.mode !== 'free' || a.copyGame
            ? btn('free', '返回自由局', 'leaf', 'home')
            : btn('records', '本机纪录', 'leaf', 'trophy')
        )
    )
  }
  objective() {
    const g = this.g,
      o = g.opts,
      r = g.rules
    const parts = [describe(o)]
    if (r.puzzle)
      parts.push(
        '按住投放板会吸附到 6 列 × 4 排的格点。字母从左到右，数字从后到前。看哪个位置能让最高的水果合成。'
      )
    if (o.score != null) parts.push('本题目标为 ' + fmt(o.score) + ' 分，由出题人提供。')
    if (o.mode === 'parallax')
      parts.push(
        '点合拍，拖动画面或移动 AR 镜头，让发光圈套住一颗水果。对准后按快门就能升一级。每四次合成补一次机会。'
      )
    if (o.mode === 'grow')
      parts.push('1,000 分增高，3,000 分加宽，5,000 分再次增高，10,000 分点亮扩容徽章。')
    if (o.mode === 'weekly' && r.day === 5) parts.push('每次连击的第二次合成开始，额外获得连击加成。')
    this.page(
      'objective',
      NAMES[o.mode],
      parts.map(para).join('') +
        this.numbers([
          ['箱宽', g.w],
          ['纵深', g.d],
          ['高度', g.h],
        ]) +
        play() +
        pair(btn('guide', '操作说明'), btn('share', '分享玩法')),
      this.home
    )
  }
  guide() {
    const a = this.a,
      g = this.g
    const powers = POWERS.map((s, i) => '<p><b>' + s + '果</b>　' + powerNotes[i] + '</p>').join('')
    this.page(
      'guide',
      '怎么玩',
      para(
        '在绿色投放板上滑动，左右选位置，上下调远近。松手投放，滑出边界取消。点红色按钮也能直接投到当前光圈。'
      ) +
        '<div class="ladder">' +
        FRUITS.map(
          (name, l) =>
            '<div>' +
            this.fruit(l, 54, a.showPrivate) +
            '<span>' +
            name +
            '</span><small>' +
            (l ? '+' + 2 ** l + ' 分' : '起点') +
            '</small></div>'
        ).join('') +
        '</div>' +
        para(
          '碰到相同水果就升级。连着合成两次，第二次加成到 1.5 倍。第 3、4 次翻倍，第 5 次起三倍。两只西瓜合成黄金西瓜，奖励 1,000 分，还能清掉周围小果。'
        ) +
        title('看准再投') +
        para(
          '拖动果箱换角度。按住眼睛透视前排，点准星复位。白色虚线预告第一次接触，金圈表示可以直接合成。电脑也可用方向键和空格。'
        ) +
        (g.rules.casual
          ? para('越线后有 3 秒救险时间。左侧回箭头可撤回三次，旁边带晃动线的方块每局可摇匀一次。')
          : '') +
        title('魔法果') +
        powers +
        play(),
      this.home
    )
  }
  settings() {
    const p = this.a.prefs
    this.page(
      'settings',
      '游戏设置',
      toggle('mute', '静音', p.mute) +
        toggle('reduce', '减少动态效果', p.reduce) +
        toggle('left', '左手操作', p.left, '对调两侧工具位置') +
        toggle('confirm', '投放前再确认', p.confirm, '松手后点「确认投放」才会掉落') +
        toggle('cards', '合成后自动翻卡', p.cards) +
        toggle('hide', '隐藏个人照片', p.hide, '切换为内置水果，保留本地主题') +
        choice(
          'quality',
          '画面精度',
          ['自动调节', '精细', '省电'],
          ['auto', 'fine', 'lite'].indexOf(p.quality)
        ) +
        tip('省电模式保留水果细节和碰撞规则，减少屏幕渲染像素。') +
        btn('applySettings', '保存设置', 'primary', 'yes') +
        btn('data', '本机数据与隐私', 'plain'),
      'pause'
    )
  }
  applySettings() {
    const a = this.a,
      p = a.prefs
    for (const key in p) if (typeof p[key] === 'boolean') p[key] = $('#' + key).checked
    p.quality = ['auto', 'fine', 'lite'][+$('#quality').value]
    a.applyPrefs()
    a.store('prefs', p)
    if (!p.mute) a.sound.start()
    a.sheet.hide()
    notify('设置已保存')
  }
  scenes() {
    this.page(
      'scenes',
      '场景衣橱',
      '<div class="scenegrid">' +
        sceneKeys
          .map(
            (k) =>
              '<button data-act="scene:' +
              k +
              '" class="swatch ' +
              k +
              (this.a.scene === k ? ' current' : '') +
              '"><span>' +
              SCENES[k] +
              '</span></button>'
          )
          .join('') +
        '</div>' +
        tip('只换果箱配色和背景。碰撞、掉落和挑战条件保持不变。') +
        play(),
      this.home
    )
  }
  records() {
    const a = this.a,
      g = this.g,
      s = g.state
    const best = Math.max(s.score, a.savedBest || 0)
    this.page(
      'records',
      '我的果园',
      '<div class="featured">' +
        this.fruit(Math.min(8, s.top), 94) +
        '<h3>' +
        rank(best) +
        '</h3><small>' +
        NAMES[g.opts.mode] +
        ' · 本机最高 ' +
        fmt(best) +
        ' 分</small></div>' +
        this.numbers([
          ['当前得分', fmt(s.score)],
          ['最高连击', s.max],
          ['合成次数', s.stars],
        ]) +
        para(
          '这局最大的水果是' +
            (s.gold ? '黄金西瓜' : FRUITS[s.top]) +
            '。' +
            (s.used ? '已使用 ' + s.used + ' 次救险工具。' : '')
        ) +
        stack(
          row(
            'album',
            '回忆相册',
            '已翻开 ' + a.theme.items.filter((x) => x?.opened).length + ' 张回忆卡',
            'photos'
          ) + row('scenes', '场景衣橱', '七种场景配色', 'star')
        ) +
        challenge('share', '生成战绩海报') +
        play(),
      this.home
    )
  }
  modes() {
    const make = (m, i) =>
      row(
        'choose:' + m,
        NAMES[m],
        ruleText[m],
        ['box', 'aim', 'shake', 'plus', 'star', 'camera', 'gift', 'trophy'][i]
      )
    this.page(
      'modes',
      '选个玩法',
      title('自己玩') +
        stack(SINGLE.slice(0, 6).map(make).join('')) +
        title('一起玩') +
        stack(
          SINGLE.slice(6)
            .map((m, i) => make(m, i + 6))
            .join('')
        ) +
        btn('daily', '今日挑战与好友出题', 'leaf', 'flag'),
      this.home
    )
  }
  choose(m) {
    if (!SINGLE.includes(m)) return
    const a = this.a
    const save = a.saved('play.' + m)
    if (m === this.g.opts.mode && !this.g.over && !a.copyGame) {
      a.sheet.hide()
      return
    }
    this.selection = { mode: m }
    this.savedPlay = save
    const local = m === 'duo' || m === 'versus'
    this.page(
      'choose',
      NAMES[m],
      '<div class="featured">' +
        this.fruit(['duo', 'versus'].includes(m) ? 7 : 5, 104) +
        '</div>' +
        para(describe(this.selection)) +
        (local ? tip('交给朋友时自动隐藏私人照片。') : '') +
        (save ? play('restoreMode', '继续上局 · ' + fmt(save.state.score) + ' 分') : '') +
        btn('newMode', save ? '重新开始' : '开始游戏', save ? 'secondary' : 'primary', 'play'),
      'modes'
    )
  }
  daily() {
    const d = today(),
      day = settings({ mode: 'weekly', date: d }).day
    this.page(
      'daily',
      '今日挑战',
      '<div class="featured rescue">' +
        this.fruit(8, 83) +
        '<div><small>' +
        dayLabel(d) +
        ' · 每日同题</small><h3>三投救场</h3><p>三颗水果，让整箱回到红线下</p></div></div>' +
        play('preview:rescue', '挑战今天的果箱') +
        title('一分钟内') +
        stack(
          row('preview:one', '一投绝杀', '找准唯一一次出手机会', 'aim') +
            row('preview:guess', '猜猜连击', '三选一，猜哪一投得分高', 'star') +
            row('preview:finish', '接最后一投', '看前两投，接手最后一颗', 'play')
        ) +
        title('再来一局') +
        stack(
          row('preview:crisis', '西瓜危机', '三十投内合出西瓜', 'flag') +
            row('preview:weekly', '每日变奏', dailyNames[day] + ' · 30 投', 'swap')
        ) +
        title('邀请朋友') +
        stack(
          row('custom', '我要出题', '自选重力、果箱、限投或限时', 'game') +
            row('gift', '送一张纸条', '合出水果，解锁祝福', 'gift')
        ) +
        btn('share', '分享当前战绩', 'leaf', 'share'),
      this.home
    )
  }
  previewMode(mode) {
    const o = { mode }
    if (['one', 'guess', 'crisis'].includes(mode)) o.layout = layoutFor()
    if (['weekly', 'rescue', 'finish'].includes(mode)) o.date = today()
    if (mode === 'finish')
      o.moves = layouts.puzzles[Number(o.date) % layouts.puzzles.length].demo.slice(0, 4)
    this.preview(o)
  }
  preview(o, link = false) {
    this.invite = o
    const m = o.mode,
      layout = layouts.puzzles[(Number(o.date) || o.layout) % layouts.puzzles.length]
    if (m === 'finish' && o.moves !== layout.demo.slice(0, 4)) return this.invalid(true)
    const test = new BoxGame(o)
    const queue = [test.current, test.state.queue[1], test.next()]
    test.dispose()
    const preview =
      SHORT.includes(m) && m !== 'guess'
        ? '<div class="previews">' +
          queue
            .slice(0, m === 'one' ? 1 : 3)
            .map((b) => this.fruit(b.l, 64))
            .join('') +
          '</div>'
        : '<div class="featured">' +
          this.fruit(m === 'gift' ? (o.target === 'three' ? 2 : +o.target - 1) : 8, 89) +
          '</div>'
    const head = (o.date ? dayLabel(o.date) + ' · ' : '') + NAMES[m]
    this.page(
      'preview',
      head,
      preview +
        para(describe(o)) +
        (o.score != null
          ? '<div class="reference">对方给出的目标 <b>' + fmt(o.score) + ' 分</b></div>'
          : '') +
        (m === 'guess' && o.pick ? tip('好友已经选好了，揭晓时一起看答案。') : '') +
        (m === 'finish'
          ? tip('前两投为 ' + esc(o.moves.slice(0, 2)) + ' 和 ' + esc(o.moves.slice(2)) + '。')
          : '') +
        (o.theme ? tip('场景 · ' + SCENES[o.theme]) : '') +
        (link ? tip('接受后开始新挑战。你原来的自由局将单独保留。') : '') +
        play(
          'accept',
          m === 'replay' ? '观看回放' : m === 'gift' ? '打开礼物' : link ? '接受挑战' : '开始挑战'
        ) +
        (m === 'custom' && !link
          ? tip('先自己试玩，结束后再开擂台。')
          : challenge('invite', '发给好友')) +
        (link ? btn('free', '继续我的自由局', 'plain') : ''),
      link ? 'free' : m === 'custom' ? 'custom' : 'daily'
    )
  }
  invalid(prefix = false) {
    this.page(
      'invalid',
      '这份邀请暂时打不开',
      para(
        prefix
          ? '前两投没有通过解法验证。可以换一道已验证的题，或者回到自己的果箱。'
          : '链接缺少参数、日期不正确或玩法版本不匹配。你原来的进度没有改变。'
      ) +
        play('free', '回到自由局') +
        btn('preview:finish', '换一道精选题'),
      'free'
    )
  }
  custom() {
    const p = this.a.prefs
    this.page(
      'custom',
      '我要出题',
      choice('box', '果箱', ['极限小箱', '标准箱', '大箱'], 1) +
        choice('gravity', '重力', ['0.5 倍', '1 倍', '2 倍'], 1) +
        choice('pool', '水果', ['低级混合', '只掉樱桃', '只掉蓝莓', '浆果组合']) +
        choice('cap', '规则', ['不限投数', '10 投', '20 投', '50 投', '30 秒', '60 秒'], 1) +
        choice('power', '魔法果', ['关闭', '每五投一颗']) +
        choice('scene', '场景', Object.values(SCENES), sceneKeys.indexOf(p.theme)) +
        tip('先试玩再发题。同一个链接使用相同的水果顺序，不会发送你的照片。') +
        btn('testRule', '预览挑战', 'primary', 'flag'),
      'daily'
    )
  }
  customTest() {
    const rule = 'x' + ['box', 'gravity', 'pool', 'cap', 'power'].map((k) => $('#' + k).value).join('')
    this.preview({ mode: 'custom', seed: randomSeed(), rule, theme: sceneKeys[+$('#scene').value] })
  }
  gift() {
    const options = Object.keys(NOTES)
    this.page(
      'gift',
      '藏一张祝福纸条',
      choice('unlock', '解锁条件', ['合成三次', ...FRUITS.slice(1).map((n) => '合出' + n)]) +
        title('选一句祝福') +
        options
          .map(
            (k, i) =>
              '<label class="wish"><input type="radio" name="wish" value="' +
              k +
              '" ' +
              (i ? '' : 'checked') +
              '><span>' +
              NOTES[k] +
              '</span></label>'
          )
          .join('') +
        tip('网址只带公开的祝福编号。你写给自己的寄语和私人照片不会出现在链接中。') +
        btn('makeGift', '生成礼物链接', 'primary', 'gift'),
      'daily'
    )
  }
  giftCard() {
    this.page(
      'note',
      '收到一张纸条',
      '<div class="postcard">' +
        this.fruit(6, 126) +
        '<h3>' +
        NOTES[this.g.opts.message] +
        '</h3></div>' +
        play() +
        btn('gift', '我也送一张', 'secondary', 'gift')
    )
  }
  treat() {
    const note = Object.values(NOTES)[this.g.state.count % Object.keys(NOTES).length]
    this.page(
      'treat',
      '惊喜果掉了一张卡',
      '<div class="postcard">' +
        this.fruit(this.g.state.count % 9, 115) +
        '<h3>' +
        note +
        '</h3></div>' +
        play()
    )
  }
  handoff() {
    const s = this.g.state
    this.page(
      'pass',
      '轮到玩家' + (s.turn % 2 ? '二' : '一') + '了',
      para(
        '已经完成 ' +
          s.turn +
          ' 棒，合计 ' +
          fmt(s.score) +
          ' 分。把手机交给下一位，看谁能合出更大的水果。'
      ) +
        play('resume', '我来接棒') +
        btn('exportRelay', '导出接力文件', 'secondary', 'down'),
      null
    )
  }

  result() {
    const a = this.a,
      g = this.g,
      s = g.state,
      o = g.opts,
      m = o.mode
    let label = g.over === 'fail' ? '果箱满了' : '本局完成'
    let notes = '',
      actions = '',
      again = '再来一局'
    if (a.badFinish) return this.invalid(true)
    if (m === 'versus' && !a.second) {
      a.first = { score: s.score, max: s.max }
      this.page(
        'pass',
        '轮到玩家二了',
        para('第一位的成绩已封存，第二位将使用相同开局和发果顺序。两局结束后一起揭晓！') +
          play('second', '玩家二开始') +
          btn('free', '结束对决', 'plain'),
        null
      )
      return
    }
    if (m === 'versus' && a.second) {
      const p = a.first.score
      label = s.score === p ? '平分秋色' : s.score > p ? '玩家二获胜' : '玩家一获胜'
      notes = this.numbers([
        ['玩家一', p],
        ['玩家二', s.score],
      ])
    }
    if (g.rules.puzzle) {
      label = g.over === 'win' ? '救场成功！' : '再试一个落点'
      again = '再试这题'
      if (m === 'guess') {
        const max = Math.max(...s.choices.map((c) => c.score))
        const right = s.choices.map((c, i) => (c.score === max ? 'ABC'[i] : '')).join('、')
        label = right.includes(a.guess) ? '猜对了！' : '最高分在 ' + right
        notes =
          this.numbers(s.choices.map((c, i) => ['ABC'[i] + ' · ' + c.k, c.score + ' 分'])) +
          para(
            '你选了 ' + a.guess + (o.pick ? '，好友选了 ' + o.pick : '') + '。' + right + ' 的分数最高。'
          )
        actions = challenge('shareGuess', '让朋友也猜猜')
      } else {
        notes = para(
          '这次的落点　' +
            s.moves.join(' → ') +
            (g.over === 'win' ? '。果箱已回到红线下。' : '。试着让最高处的水果碰到同伴。')
        )
        if (a.autoDemo) {
          label = g.over === 'win' ? '回放 · 救场成功' : '回放结束'
          again = '自己来试试'
        } else if (g.over !== 'win') actions += btn('demo', '看一次成功示范', 'leaf', 'play')
        if (s.moves.length === 3 && o.date && !a.demo) {
          const saved = read('last.' + o.date)
          if (m === 'replay' && saved?.moves?.slice(0, 4) === o.moves.slice(0, 4)) {
            notes += this.numbers([
              ['我的 ' + esc(saved.moves.slice(4)), fmt(saved.score)],
              ['回放 ' + esc(o.moves.slice(4)), s.score],
            ])
          } else if (m !== 'replay')
            a.store('last.' + o.date, { moves: s.moves.join(''), score: s.score })
          actions += challenge('shareReplay', '分享三投回放')
        }
      }
    }
    if (m === 'crisis') label = g.over === 'win' ? '西瓜诞生！' : '挑战未完成'
    if (m === 'weekly' && s.gold) label = '黄金西瓜诞生！'
    if (o.score != null) {
      const d = s.score - o.score
      label = d === 0 ? '恰好平手' : d > 0 ? '超过目标 ' + fmt(d) + ' 分' : '还差 ' + fmt(-d) + ' 分'
      notes += para('好友给出的参考分是 ' + fmt(o.score) + ' 分。')
    }
    if (['beat', 'ring', 'custom'].includes(m)) {
      if (m !== 'ring' || s.score > o.score) actions += challenge('ring', '用我的成绩开擂台')
      actions += challenge('same', '分享这道题')
    }
    if (SINGLE.includes(m) && m !== 'versus') {
      if (s.score > a.savedBest) notes += tip('刷新本机纪录！')
      actions += challenge('share', '生成战绩图')
    } else if (!actions) actions += challenge('share', '分享挑战')
    this.page(
      'result',
      label,
      '<div class="featured result">' +
        this.fruit(Math.min(8, s.top), 92) +
        '<div><small>' +
        NAMES[m] +
        '</small><h3>' +
        fmt(s.score) +
        ' 分</h3></div></div>' +
        notes +
        this.numbers([
          ['投放', s.count],
          ['最高连击', s.max],
          ['最大水果', s.gold ? '黄金西瓜' : FRUITS[s.top]],
        ]) +
        play('again', again) +
        actions +
        pair(btn('daily', '今日挑战'), btn('free', '回到自由局', 'leaf', 'home')),
      null
    )
  }
  confirmRestart() {
    this.page(
      'restart',
      '重新开始本局？',
      para('当前这局的进度会被替换。照片主题和已经完成的纪录会保留。') +
        play('again', '重新开始') +
        btn('resume', '继续当前局'),
      'pause'
    )
  }
  again(demo = false) {
    const a = this.a,
      o = { ...this.g.opts }
    if (o.mode === 'replay' || (demo && o.mode === 'finish')) {
      o.mode = 'rescue'
      delete o.moves
    }
    if (SINGLE.includes(o.mode)) o.seed = randomSeed()
    a.start(o, null, { demo, copy: a.copyGame })
    if (demo && o.mode === 'one') a.automatic = a.game.state.one
  }
  files() {
    const a = this.a,
      g = this.g,
      allow = a.slot && !g.busy && !g.over
    const backup = a.saved('copy')
    this.page(
      'files',
      '存档与接力',
      tip('存档仅包含当前局面和投放顺序，不含照片、昵称、相机画面或寄语。导入生成独立副本。') +
        (allow
          ? btn('exportSave', '备份当前局面', 'primary', 'down') +
            btn('exportRelay', '把这一棒交给朋友', 'secondary', 'share')
          : para(
              g.busy
                ? '等水果落稳后再备份。'
                : '普通自由、练习、魔法或同机接力局可以导出。挑战局可直接分享题目。'
            )) +
        (backup
          ? row(
              'resumeCopy',
              '继续上次导入的副本',
              NAMES[backup.opts.mode] + ' · ' + fmt(backup.state.score) + ' 分',
              'play'
            )
          : '') +
        title('从本地文件打开') +
        '<input type="file" id="packet" accept=".json,application/json" hidden>' +
        btn('pickFile', '选择文件', 'leaf', 'plus') +
        tip('支持从这里导出的存档、接力文件和照片主题包。好友可各自接着玩，成绩不会自动同步。') +
        btn('data', '管理本机数据', 'plain'),
      'pause'
    )
    $('#packet').onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      try {
        const info = await importFile(file)
        if (a.modal !== 'files') return
        if (info.kind === 'theme') return this.workshop.previewPacket(info.data)
        this.backup = info.data
        const s = info.data.state
        this.page(
          'restore',
          '导入' + (info.kind === 'relay' ? '接力局面' : '游戏进度'),
          para(NAMES[info.data.opts.mode] + ' · 第 ' + (s.turn + 1) + ' 棒') +
            this.numbers([
              ['已投', s.count],
              ['得分', fmt(s.score)],
              ['水果数', info.data.balls.length],
            ]) +
            tip('导入后将替换上一次导入的副本，原来的自由局不受影响。') +
            play('startCopy', '接着玩'),
          'files'
        )
      } catch (error) {
        notify(error.message)
      }
      e.target.value = ''
    }
  }
  data() {
    this.page(
      'data',
      '本机数据与隐私',
      para(
        '这款游戏不需要账号。进度、设置和本机纪录保存在当前浏览器。清理网站数据、切换设备或浏览器后可能无法找回。'
      ) +
        para(
          '照片默认只在本次页面使用。勾选保留后，裁剪图和寄语将保存在此浏览器。同一网站域名下的其他页面可能共享存储，请勿放入敏感内容。'
        ) +
        para(
          '相机只在你主动开启实景时使用。普通分享链接不携带照片或自写文字。导出文件和带照片的明信片请自行保管。'
        ) +
        btn('clear:theme', '删除照片主题', 'secondary') +
        btn('clear:records', '清除本机纪录', 'secondary') +
        btn('clear:games', '清除游戏进度', 'dangerous') +
        tip('<a href="./licenses.txt" target="_blank" rel="noopener">开源组件与实景引擎许可</a>'),
      'pause'
    )
  }
  clear(k) {
    const label = { theme: '照片主题', records: '本机纪录', games: '所有本地游戏进度' }[k]
    this.page(
      'clear',
      '确认删除' + label + '？',
      para('此操作无法撤回。请先确认需要的内容已经导出。') +
        btn('data', '取消', 'leaf') +
        btn('delete:' + k, '确认删除', 'dangerous'),
      'data'
    )
  }
  async remove(k) {
    const a = this.a
    if (k === 'games') {
      for (const slot of [...SINGLE.map((m) => 'play.' + m), 'copy']) write(slot, null)
      a.temporary = Object.create(null)
      a.start({ mode: 'free' })
    } else if (k === 'records') {
      a.records = {}
      a.savedBest = 0
      a.store('records', null)
      try {
        for (const key of Object.keys(localStorage))
          if (key.startsWith('fruit-moments.v1.last.')) localStorage.removeItem(key)
      } catch {}
      this.data()
    } else if (k === 'theme') {
      try {
        await db('delete')
        write('remember', null)
      } catch {
        if (a.remember || read('remember')) {
          notify('未能删除照片，请在浏览器中清除本站数据')
          return
        }
      }
      a.remember = false
      a.theme = { title: '我的水果盒', items: Array(9).fill(null) }
      this.workshop.reset()
      await a.refreshPhotos()
      this.data()
    }
    notify('已清除')
  }
  async act(k, arg, el) {
    const a = this.a,
      g = this.g,
      o = g.opts,
      s = g.state
    if (
      [
        'modes',
        'daily',
        'records',
        'guide',
        'settings',
        'applySettings',
        'objective',
        'scenes',
        'custom',
        'gift',
        'files',
        'result',
        'data',
      ].includes(k)
    )
      return this[k]()
    if (k === 'pause') return this.pause()
    if (k === 'restart') return this.confirmRestart()
    if (k === 'again' || k === 'demo') return this.again(k === 'demo')
    if (k === 'choose') return this.choose(arg)
    if (k === 'restoreMode') return a.start(this.selection, this.savedPlay)
    if (k === 'newMode') return a.start(this.selection)
    if (k === 'preview') return this.previewMode(arg)
    if (k === 'accept') return a.start(this.invite)
    if (k === 'second') return a.start({ ...o }, null, { second: true })
    if (k === 'testRule') return this.customTest()
    if (k === 'scene') {
      a.prefs.theme = arg
      delete o.theme
      a.store('prefs', a.prefs)
      a.applyPrefs()
      a.sheet.hide()
      a.flush()
      return
    }
    if (k === 'share') return this.sharing.options()
    if (k === 'invite') return this.sharing.show(this.invite, 'previewReturn', false)
    if (k === 'previewReturn') return this.preview(this.invite)
    if (k === 'makeGift') {
      const n = +$('#unlock').value
      const gift = {
        mode: 'gift',
        target: n ? String(n + 1) : 'three',
        message: $('input[name=wish]:checked').value,
        theme: a.scene,
      }
      return this.sharing.show(gift, 'gift', false)
    }
    if (k === 'finishInvite')
      return this.sharing.show({ mode: 'finish', date: o.date, moves: s.moves.join('') }, 'resume', false)
    if (k === 'shareReplay')
      return this.sharing.show({ mode: 'replay', date: o.date, moves: s.moves.join('') }, 'result')
    if (k === 'shareGuess') return this.sharing.show({ ...o, pick: a.guess }, 'result')
    if (k === 'ring')
      return this.sharing.show(
        { mode: 'ring', rule: o.rule || 'std', seed: s.seed, score: s.score, theme: a.scene },
        this.home
      )
    if (k === 'same') return this.sharing.show(o, this.home)
    if (k === 'clear') return this.clear(arg)
    if (k === 'delete') return this.remove(arg)
    if (k === 'pickFile') return $('#packet').click()
    if (k === 'resumeCopy' || k === 'startCopy') {
      const save = k === 'resumeCopy' ? a.saved('copy') : this.backup
      if (!save) return this.files()
      a.start(save.opts, save, { copy: true })
      a.persist()
      return
    }
    if (k === 'exportSave' || k === 'exportRelay') {
      const save = g.save(false)
      jsonFile(k === 'exportRelay' ? 'relay' : 'save', save)
      notify('正在导出，不包含照片')
      return
    }
    if (k.startsWith('share')) return this.sharing.act(k, arg)
    return this.workshop.act(k, arg, el)
  }
}
