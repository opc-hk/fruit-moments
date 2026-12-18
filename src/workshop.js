import { FRUITS, COLORS, clamp } from './rules.js'
import { roundPath } from './canvas.js'
import { btn, row, stack, tip, title, para, pair, esc, ico, notify, toggle, $, $$ } from './ui.js'
import { canvas, picture } from './art.js'
import { jsonFile, saveFile } from './storage.js'
export class Workshop {
  constructor(a, menu) {
    this.a = a
    this.m = menu
    this.reset()
  }
  reset() {
    this.editor = null
    this.packet = null
    this.selected = null
    this.crop = null
    this.editToken = 0
    this.temp = false
  }
  image(i, item, dim = 72) {
    return item?.img
      ? '<img class="circlepic" style="--accent:' +
          COLORS[i] +
          ';width:' +
          dim +
          'px;height:' +
          dim +
          'px" src="' +
          item.img +
          '" alt="' +
          FRUITS[i] +
          '">'
      : this.m.fruit(i, dim)
  }
  async open() {
    const { a, m } = this
    const theme = a.theme,
      items = theme.items
    this.editToken++
    this.crop = null
    const cards = items
      .map(
        (it, i) =>
          '<button data-act="edit:' +
          i +
          '" class="fruitchoice ' +
          (it ? 'filled' : '') +
          '">' +
          this.image(i, it, 61) +
          '<span>' +
          esc(it?.name || FRUITS[i]) +
          '</span><small>' +
          (it ? (it.opened ? '已解锁' : '待合成') : ico('plus')) +
          '</small></button>'
      )
      .join('')
    m.page(
      'photos',
      '定制果箱',
      para('选一颗水果，放进照片或一句话。第一次合成时，翻开你的回忆卡。') +
        '<div class="ladder">' +
        cards +
        '</div>' +
        btn('wear', a.showPrivate ? '回到果箱' : '在自由局使用', 'primary', 'play') +
        pair(btn('album', '回忆相册', 'secondary', 'photos'), btn('gift', '送祝福', 'leaf', 'gift')) +
        tip(
          a.remember
            ? '已选择记住主题，仅保存在当前浏览器。'
            : '照片仅本次使用，刷新后会清除。你可以在编辑时勾选保留。'
        ) +
        stack(row('themeOptions', '主题与备份', esc(theme.title) + ' · 导入或导出', 'down')),
      m.home
    )
  }
  async edit(i) {
    const { a, m } = this
    const old = a.theme.items[i]
    this.selected = i
    const token = ++this.editToken
    this.crop = null
    this.editor = old?.img || ''
    m.page(
      'edit',
      '装饰' + FRUITS[i],
      '<div id="cropbox" style="--accent:' +
        COLORS[i] +
        '"><canvas id="crop" width="512" height="512"></canvas><i></i></div>' +
        '<div class="zoom" hidden><span>缩放</span><input type="range" id="zoom" min="1" max="4" step=".01" value="1"></div>' +
        '<input type="file" id="photoFile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden>' +
        '<div class="pickPhoto">' +
        btn('selectImage', old?.img ? '更换照片' : '选择照片', 'leaf', 'camera') +
        '<button data-act="dropPhoto" id="dropPhoto" class="plain" ' +
        (old?.img ? '' : 'hidden') +
        '>移除照片</button></div>' +
        '<label class="textField">昵称<input id="nick" placeholder="' +
        FRUITS[i] +
        '，可不填" maxlength="16" value="' +
        esc(old?.name) +
        '"></label>' +
        '<label class="textField">寄语<textarea id="words" maxlength="100" rows="2" placeholder="合成后才会看见这句话">' +
        esc(old?.note) +
        '</textarea></label>' +
        toggle('remember', '在本浏览器记住主题', a.remember, '默认仅本次使用，不上传照片') +
        tip('可只写字。拖动照片调整取景，保存时只保留裁剪图。本站同域页面可能共享本地存储。') +
        btn('savePhoto', '保存并试玩', 'primary', 'yes') +
        (old ? btn('removePhoto', '清除这颗水果的定制', 'plain') : ''),
      'photos'
    )
    const can = $('#crop')
    const bind = (im, original = false) => {
      if (token !== this.editToken || !can.isConnected) return
      this.crop = { im, x: 0, y: 0, z: 1, original }
      $('.zoom').hidden = false
      $('#dropPhoto').hidden = false
      $('#zoom').value = 1
      this.paint()
    }
    $('#photoFile').onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      if (file.size > 25e6 || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) {
        notify('请选择 25 MB 内的 JPG、PNG 或 WebP 图片')
        return
      }
      const url = URL.createObjectURL(file)
      try {
        const im = await picture(url)
        if (im.width * im.height > 65000000) throw Error('照片尺寸过大，请先缩小')
        bind(im)
      } catch (err) {
        notify(err.message)
      } finally {
        URL.revokeObjectURL(url)
        e.target.value = ''
      }
    }
    $('#zoom').oninput = (e) => {
      if (this.crop) {
        this.crop.z = +e.target.value
        this.paint()
      }
    }
    let drag = null
    can.onpointerdown = (e) => {
      if (!this.crop || !e.isPrimary) return
      can.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    can.onpointermove = (e) => {
      if (!drag || !this.crop || drag.id !== e.pointerId) return
      this.crop.x += ((e.clientX - drag.x) * 512) / can.clientWidth
      this.crop.y += ((e.clientY - drag.y) * 512) / can.clientHeight
      drag.x = e.clientX
      drag.y = e.clientY
      this.paint()
    }
    can.onpointerup = can.onpointercancel = () => (drag = null)
    this.paint()
    if (old?.img) bind(await picture(old.img), true)
  }
  paint() {
    const can = $('#crop'),
      t = can.getContext('2d'),
      c = this.crop
    t.fillStyle = '#fff1d3'
    t.fillRect(0, 0, 512, 512)
    if (!c) {
      t.drawImage(this.a.art[this.selected].im, 0, 0, 512, 512)
      return
    }
    const scale = (512 / Math.min(c.im.width, c.im.height)) * c.z
    const w = c.im.width * scale,
      h = c.im.height * scale
    c.x = clamp(c.x, (512 - w) / 2, (w - 512) / 2)
    c.y = clamp(c.y, (512 - h) / 2, (h - 512) / 2)
    t.imageSmoothingQuality = 'high'
    t.drawImage(c.im, (512 - w) / 2 + c.x, (512 - h) / 2 + c.y, w, h)
  }
  async save(remove = false) {
    const a = this.a,
      i = this.selected
    const name = $('#nick').value.trim(),
      note = $('#words').value.trim()
    if (!remove && !name && !note && !this.crop) {
      notify('先选照片、写昵称或留一句话')
      return
    }
    const c = this.crop
    const img = c
      ? c.original && c.z === 1
        ? this.editor
        : $('#crop').toDataURL('image/jpeg', 0.88)
      : null
    const it = remove ? null : { name, note, img, opened: false }
    const next = $('#remember').checked
    a.theme.items[i] = it
    a.remember = next
    const stored = await a.rememberTheme()
    this.crop = null
    this.editor = null
    await a.refreshPhotos()
    if (remove) {
      await this.open()
      notify('已恢复原版水果')
      return
    }
    await this.wear()
    if (stored) notify(FRUITS[i] + '已更新' + (next ? '，仅保存在此浏览器' : '，仅本次使用'))
  }
  async wear() {
    const a = this.a
    a.prefs.hide = false
    a.store('prefs', a.prefs)
    if (!a.showPrivate || a.game.over) a.free()
    else {
      a.applyPrefs()
      a.sheet.hide()
      a.flush()
    }
  }
  card(ids, from = 'resume') {
    const { a, m } = this
    const content = ids
      .map((i) => {
        const item = a.theme.items[i]
        if (!item) return ''
        return (
          '<div class="postcard">' +
          (item.img ? '<img src="' + item.img + '" class="memory" alt="回忆照片">' : m.fruit(i, 108)) +
          '<small>' +
          FRUITS[i] +
          ' · ' +
          esc(a.theme.title) +
          '</small>' +
          '<h3>' +
          esc(item.name || FRUITS[i]) +
          '</h3><p>' +
          esc(item.note || '又收集到一颗甜甜的回忆。') +
          '</p></div>'
        )
      })
      .join('')
    m.page(
      'memory',
      from === 'resume' ? '回忆卡解锁了！' : '我的回忆卡',
      content + btn(from, from === 'resume' ? '继续游戏' : '返回相册', 'primary', 'yes'),
      from
    )
  }
  album() {
    const { a, m } = this,
      it = a.theme.items
    const list = it
      .map((item, i) =>
        item
          ? '<button data-act="' +
            (item.opened ? 'memory:' : 'edit:') +
            i +
            '" class="albumtile">' +
            this.image(i, item, 82) +
            '<span>' +
            esc(item.name || FRUITS[i]) +
            '</span><small>' +
            (item.opened ? '翻开看看' : '合成后解锁') +
            '</small></button>'
          : ''
      )
      .join('')
    const count = it.filter((x) => x?.opened).length
    m.page(
      'album',
      '回忆相册',
      title(esc(a.theme.title)) +
        tip('已翻开 ' + count + ' / ' + it.filter(Boolean).length + ' 张 · 只在这台设备查看') +
        (list
          ? '<div class="ladder">' + list + '</div>'
          : '<div class="featured">' +
            m.fruit(2, 99) +
            para('先给草莓留一句话，回到果箱让两颗草莓相碰吧。') +
            '</div>') +
        (count ? btn('postcard', '制作回忆明信片', 'primary', 'photos') : '') +
        btn('photos', '定制水果', 'leaf', 'plus'),
      'photos'
    )
  }
  options() {
    const { a, m } = this
    m.page(
      'themeOptions',
      '主题与备份',
      '<label class="textField">主题名<input id="themeTitle" maxlength="24" value="' +
        esc(a.theme.title) +
        '"></label>' +
        toggle('remember', '在本浏览器记住主题', a.remember, '只保存裁剪后的照片和文字') +
        tip('同域页面可能共享存储。取消勾选并保存，会清除浏览器里的主题副本，当前页面仍可继续使用。') +
        btn('saveTheme', '保存主题设置', 'primary', 'yes') +
        title('自愿传递的文件') +
        para(
          '可以只导出选中的水果。朋友打开文件后会看到裁剪照片、昵称和寄语。相机画面、原图和游戏进度不会打包。'
        ) +
        btn('packet', '选择要导出的水果', 'secondary', 'down') +
        btn('files', '从文件导入', 'secondary', 'plus') +
        btn('clear:theme', '删除本机主题', 'plain'),
      'photos'
    )
  }
  packetSelect() {
    const { a, m } = this
    const list = a.theme.items
      .map((it, i) =>
        it
          ? '<label class="switch">' +
            this.image(i, it, 45) +
            '<span>' +
            esc(it.name || FRUITS[i]) +
            '</span><input name="packetItem" type="checkbox" value="' +
            i +
            '"></label>'
          : ''
      )
      .join('')
    m.page(
      'packet',
      '选择主题内容',
      list
        ? list +
            tip('勾选项目将包含裁剪图、昵称与寄语。请只分享给信任的人。') +
            btn('packetPreview', '预览导出内容', 'primary')
        : para('先为一颗水果添加内容吧。') + btn('photos', '去定制', 'leaf'),
      'themeOptions'
    )
  }
  packetPreview() {
    const selected = $$('input[name=packetItem]:checked').map((e) => +e.value)
    if (!selected.length) {
      notify('请先选择水果')
      return
    }
    this.previewPacket(
      {
        title: this.a.theme.title,
        items: this.a.theme.items.map((it, i) =>
          selected.includes(i) ? { ...it, opened: false } : null
        ),
      },
      true
    )
  }
  previewPacket(theme, exporting = false) {
    this.packet = theme
    const m = this.m
    const list = theme.items
      .map((item, i) =>
        item
          ? '<article class="fileitem">' +
            this.image(i, item, 60) +
            '<div><b>' +
            esc(item.name || FRUITS[i]) +
            '</b>' +
            para(esc(item.note || '无寄语')) +
            '</div></article>'
          : ''
      )
      .join('')
    m.page(
      'themePreview',
      exporting ? '导出前预览' : '导入前预览',
      title(esc(theme.title)) +
        list +
        tip(
          exporting
            ? '文件含有以上私人内容，保存后可自行发送。'
            : '先在本次页面试用这个副本。原来保存在浏览器中的主题暂时不受影响。'
        ) +
        btn(
          exporting ? 'packetExport' : 'loadTheme',
          exporting ? '确认导出主题包' : '试用这个主题',
          'primary'
        ),
      exporting ? 'packet' : 'files'
    )
  }

  async postcard() {
    const { a, m } = this
    const items = a.theme.items.map((it, i) => (it?.opened ? i : -1)).filter((i) => i >= 0)
    const rows = Math.ceil(items.length / 3)
    const c = canvas(900, 258 + rows * 305),
      t = c.getContext('2d')
    const bg = t.createLinearGradient(0, 0, 0, c.height)
    bg.addColorStop(0, '#fff2cd')
    bg.addColorStop(1, '#ffad85')
    t.fillStyle = bg
    t.fillRect(0, 0, 900, c.height)
    t.drawImage($('.logo'), 328, 23, 244, 81)
    t.fillStyle = '#542b16'
    t.font = '900 42px system-ui'
    t.textAlign = 'center'
    t.fillText(a.theme.title, 450, 165, 812)
    items.forEach((i, j) => {
      const row = Math.floor(j / 3),
        count = Math.min(3, items.length - row * 3)
      const x = 450 + ((j % 3) - (count - 1) * 0.5) * 280,
        y = 305 + 305 * row
      t.save()
      t.translate(x, y)
      t.fillStyle = '#fffaf0'
      roundPath(t, -127, -108, 254, 279, 21)
      t.fill()
      t.save()
      t.beginPath()
      t.arc(0, 0, 91, 0, Math.PI * 2)
      t.clip()
      t.fillStyle = COLORS[i]
      t.fillRect(-95, -95, 190, 190)
      t.drawImage(a.photos[i] || a.art[i].im, -91, -91, 182, 182)
      t.restore()
      t.fillStyle = '#864529'
      t.font = '800 26px system-ui'
      t.fillText(a.theme.items[i].name || FRUITS[i], 0, 136, 224)
      t.restore()
    })
    t.fillStyle = '#89411d'
    t.font = '600 27px system-ui'
    t.fillText('果然是你  ·  收藏甜甜的每一天', 450, c.height - 39)
    this.previewImage = c.toDataURL('image/jpeg', 0.92)
    m.page(
      'postcard',
      '回忆明信片',
      '<img class="poster" src="' +
        this.previewImage +
        '" alt="已解锁的照片明信片">' +
        tip('图片中包含已翻开的私人照片和昵称，请确认后再保存。也可以长按图片。') +
        btn('savePost', '保存照片明信片', 'primary', 'down'),
      'album'
    )
  }
  async act(k, arg) {
    const a = this.a
    if (['album', 'wear', 'postcard', 'packetPreview'].includes(k)) return this[k]()
    if (k === 'photos') return this.open()
    if (k === 'edit') return this.edit(+arg)
    if (k === 'selectImage') return $('#photoFile').click()
    if (k === 'dropPhoto') {
      this.crop = null
      this.editor = null
      $('#dropPhoto').hidden = true
      $('.zoom').hidden = true
      this.paint()
      return
    }
    if (k === 'savePhoto' || k === 'removePhoto') return this.save(k === 'removePhoto')
    if (k === 'memory') return this.card([+arg], 'album')
    if (k === 'themeOptions') return this.options()
    if (k === 'saveTheme') {
      a.theme.title = $('#themeTitle').value.trim() || '我的水果盒'
      a.remember = $('#remember').checked
      if (await a.rememberTheme()) notify('已保存主题设置')
      return this.open()
    }
    if (k === 'packet') return this.packetSelect()
    if (k === 'packetExport') {
      jsonFile('theme', this.packet)
      return
    }
    if (k === 'loadTheme') {
      a.theme = this.packet
      a.remember = false
      a.tempTheme = true
      await a.refreshPhotos()
      await this.open()
      notify('已载入本次主题副本')
      return
    }
    if (k === 'savePost') saveFile(this.previewImage, 'fruit-moments.jpg')
  }
}
