import * as T from 'three'
import { btn, tip, para, notify, $ } from './ui.js'
import { canvas } from './art.js'
import { saveFile } from './storage.js'
import { clamp } from './rules.js'
import { tablePoint } from './plane.js'
import './camera.css'
const xrPath = import.meta.env.DEV ? '/node_modules/@8thwall/engine-binary/dist/' : './xr/'
let engine
function ensureEngine() {
  if (window.XR8?.XrController) return Promise.resolve(window.XR8)
  if (engine) return engine
  engine = new Promise((resolve, reject) => {
    const el = document.createElement('script')
    const done = () => {
      if (window.XR8?.XrController) {
        clearTimeout(timer)
        window.removeEventListener('xrloaded', done)
        resolve(window.XR8)
      }
    }
    const fail = () => {
      engine = null
      el.remove()
      window.removeEventListener('xrloaded', done)
      reject(Error('定位模块暂时无法加载，检查网络后再试。'))
    }
    const timer = setTimeout(fail, 28000)
    window.addEventListener('xrloaded', done)
    el.src = xrPath + 'xr.js'
    el.async = true
    el.setAttribute('data-preload-chunks', 'slam')
    el.onerror = () => {
      clearTimeout(timer)
      fail()
    }
    el.onload = done
    document.head.append(el)
  })
  return engine
}
const capable = () => !!navigator.mediaDevices?.getUserMedia && window.isSecureContext
const xrNotice =
  '<p class="tip">桌面定位使用 8th Wall XR Engine，由 Niantic Spatial 创建。Copyright © 2026 Niantic Spatial, Inc. All rights reserved. <a href="' +
  xrPath +
  'LICENSE" target="_blank" rel="noopener">XR Engine 许可协议与免责声明</a></p>'
export class TableAR {
  constructor(a) {
    this.a = a
    this.generation = 0
    this.blocked = false
    this.active = false
    this.tools = $('#xrTools')
    this.tap = new Map()
    window.addEventListener('resize', () => {
      if (this.world) {
        this.size()
        this.relocate()
      }
    })
  }
  intro() {
    const can = capable()
    const cam = can ? btn('xrCamera', '相机叠加', 'leaf', 'camera') : ''
    const device = this.a.view.is3D && can && 'DeviceOrientationEvent' in window
    this.a.sheet.open(
      'ar',
      '桌面实景',
      para('相机叠加会把果箱显示在镜头前。桌面定位还会跟踪手机移动，让你走到果箱侧面观察。') +
        (device
          ? btn('xrLoad', '试用免卡桌面定位', 'primary', 'box') +
            tip('实验功能，首次需加载定位模块。请对准光线充足、有纹理的平整桌面，缓慢横移手机。')
          : '') +
        cam +
        (!can
          ? para('此浏览器没有提供相机入口，请用系统浏览器打开 HTTPS 链接。')
          : !device
            ? tip('当前浏览器缺少定位所需的传感器或图形支持。')
            : '') +
        tip('仅在你点击后请求权限，退出或切到后台会停止相机。相机画面不会随链接分享。') +
        btn('resume', '继续普通游戏', 'secondary') +
        xrNotice,
      'resume'
    )
  }
  async act(key) {
    if (key === 'xrLoad') {
      const a = this.a
      a.sheet.open(
        'xrLoad',
        '准备桌面定位',
        '<div class="spinner"></div>' +
          para('正在加载 8th Wall 定位模块，普通游戏进度已暂停。') +
          btn('ar', '返回'),
        'ar'
      )
      try {
        const sdk = await ensureEngine()
        await sdk.loadChunk?.('slam')
        if (a.modal !== 'xrLoad') return
        a.sheet.open(
          'xrReady',
          '对准真实桌面',
          para(
            '接下来会申请相机和运动传感器权限。将手机对准桌面，轻轻左右移动。等绿色定位圈稳定后，再点放置。'
          ) +
            btn('xrBegin', '开启相机和定位', 'primary', 'box') +
            btn('ar', '取消') +
            xrNotice,
          'ar'
        )
      } catch {
        if (a.modal === 'xrLoad') this.fail('定位模块未能加载，仍可使用相机叠加。')
      }
      return
    }
    if (key === 'xrCamera') return this.begin(false)
    if (key === 'xrBegin') return this.begin(true)
    if (key === 'xrPlace') return this.place()
    if (key === 'xrRetry') return this.relocate()
    if (key === 'xrBack') return this.stop()
    if (key === 'xrCapture') return this.capture()
    if (key === 'xrSave') return saveFile(this.shot, 'fruit-camera.jpg')
  }
  async begin(world) {
    this.stop()
    const token = ++this.generation,
      a = this.a
    this.active = true
    this.world = world
    this.blocked = true
    this.tip = '正在打开相机…'
    this.shot = null
    a.sheet.hide()
    this.timer = setTimeout(() => {
      if (token === this.generation) this.fail('相机打开超时，试试用系统浏览器重新打开。')
    }, 24000)
    try {
      if (world) {
        const orientation = window.DeviceOrientationEvent
        if (orientation?.requestPermission) {
          const result = await orientation.requestPermission()
          if (result !== 'granted') throw Error('Sensor denied')
        }
        if (token !== this.generation) return
        this.worldStart(token)
      } else {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
        })
        if (token !== this.generation) {
          for (const t of stream.getTracks()) t.stop()
          return
        }
        this.stream = stream
        const v = this.attach('video')
        v.setAttribute('playsinline', '')
        v.setAttribute('webkit-playsinline', '')
        v.muted = true
        v.autoplay = true
        v.srcObject = stream
        await v.play()
        if (token !== this.generation) return
        clearTimeout(this.timer)
        stream.getVideoTracks()[0].onended = () => {
          if (this.active) this.fail('相机已断开。')
        }
        this.blocked = false
        this.buttons()
        a.hud()
        notify('相机叠加已开启，拖动果箱可旋转')
      }
    } catch (e) {
      if (token === this.generation)
        this.fail('未能开启' + (world ? '定位和相机' : '相机') + '。请检查浏览器权限，或改用普通游戏。')
    }
  }
  attach(tag) {
    const node = (this.feed = document.createElement(tag))
    node.id = 'cameraFeed'
    node.setAttribute('aria-hidden', 'true')
    document.body.insertBefore(node, $('#game'))
    document.body.classList.add('withCamera')
    return node
  }
  buttons() {
    this.tools.hidden = false
    let html = ''
    if (this.world && this.blocked) {
      html =
        '<div id="reticle"></div>' +
        btn('xrPlace', '放在这里', 'primary', 'box') +
        btn('xrBack', '退出实景')
    } else {
      html =
        (this.world ? btn('xrRetry', '重新放置') : '') + btn('xrCapture', '拍实景', 'secondary', 'camera')
    }
    this.tools.innerHTML = html
    this.tools.classList.toggle('placing', this.blocked)
  }
  fail(msg) {
    this.stop()
    this.a.sheet.open(
      'xrError',
      '实景暂时不可用',
      para(msg) +
        tip('本局进度已保留，无需重新开始。') +
        btn('resume', '继续普通游戏', 'primary', 'play') +
        btn('ar', '查看其他实景方式'),
      'resume'
    )
  }
  size() {
    if (!this.feed) return
    const r = $('#game').getBoundingClientRect()
    const pixel = Math.min(1.5, devicePixelRatio, Math.sqrt(1400000 / (r.width * r.height)))
    this.feed.width = Math.round(r.width * pixel)
    this.feed.height = Math.round(r.height * pixel)
    this.a.view.resize()
  }
  worldStart(token) {
    const a = this.a,
      xr = window.XR8
    this.attach('canvas')
    document.body.classList.add('tracked')
    this.size()
    a.view.ar = true
    this.relocate()
    const current = () => this.active && token === this.generation
    const failure = () => {
      if (current()) this.fail('定位引擎无法在当前环境启动。可以使用相机叠加或普通模式。')
    }
    xr.XrController.configure({ disableWorldTracking: false, enableWorldPoints: true, scale: 'absolute' })
    xr.addCameraPipelineModules([
      xr.GlTextureRenderer.pipelineModule(),
      xr.XrController.pipelineModule(),
      {
        name: 'fruit-table',
        onStart: () => {
          if (!current()) return
          clearTimeout(this.timer)
          xr.XrController.updateCameraProjectionMatrix({
            origin: { x: 0, y: 1, z: 0 },
            facing: { x: 0, y: 0, z: 0, w: 1 },
            nearClip: 0.01,
            farClip: 75,
          })
        },
        onUpdate: ({ processCpuResult }) => {
          if (!current() || !processCpuResult?.reality) return
          this.track(processCpuResult.reality)
        },
        onCameraStatusChange: ({ status }) => {
          if (status === 'failed') failure()
        },
        onException: failure,
      },
    ])
    const r = xr.run({
      canvas: this.feed,
      allowedDevices: xr.XrConfig.device().MOBILE,
      cameraConfig: { direction: xr.XrConfig.camera().BACK },
      glContextConfig: { alpha: false, preserveDrawingBuffer: true },
    })
    if (r?.catch) r.catch(failure)
    const touches = this.tap
    this.touch = (e) => {
      if (!current() || this.blocked || e.pointerType !== 'touch' || a.modal) return
      if (e.type === 'pointerup' || e.type === 'pointercancel') {
        touches.delete(e.pointerId)
        return
      }
      touches.set(e.pointerId, [e.clientX, e.clientY])
      if (touches.size !== 2) return
      const [u, v] = [...touches.values()]
      const length = Math.hypot(u[0] - v[0], u[1] - v[1])
      if (e.type === 'pointerdown') {
        this.startScale = this.scale
        this.startSpan = Math.max(1, length)
      }
      this.scale = clamp((this.startScale * length) / this.startSpan, 0.0025, 0.025)
    }
    for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
      $('#view').addEventListener(k, this.touch)
  }

  track(r) {
    const a = this.a,
      v = a.view,
      c = v.cam
    if (!r.rotation || !r.position || !r.intrinsics || r.trackingStatus !== 'NORMAL') {
      this.stable = 0
      if (!this.blocked) {
        this.blocked = true
        a.controls.cancel()
        this.tip = '跟踪中断 · 请再次对准桌面'
        this.buttons()
        a.hud()
      }
      this.candidate = null
      $('#reticle')?.classList.remove('lock')
      v.gl.clear()
      return
    }
    c.projectionMatrix.fromArray(r.intrinsics)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.position.copy(r.position)
    c.quaternion.set(r.rotation.x, r.rotation.y, r.rotation.z, r.rotation.w)
    c.updateMatrixWorld()
    const center = new T.Vector3(0, -0.025, 0.5).unproject(c).sub(c.position).normalize()
    if (this.blocked) {
      const hit = tablePoint(r.worldPoints, r.position, center)
      const old = this.candidate
      const delta = hit && old ? Math.hypot(hit.x - old.x, hit.y - old.y, hit.z - old.z) : Infinity
      this.stable = delta < 0.046 ? this.stable + 1 : 0
      this.candidate = hit
      const ok = this.stable >= 6
      $('#reticle')?.classList.toggle('lock', ok)
      const tipText = ok ? '位置稳定，点「放在这里」' : '对准桌面，缓慢左右移动'
      if (this.tip !== tipText) {
        this.tip = tipText
        a.hud()
      }
      v.gl.clear()
      return
    }
    if (!this.anchor) return
    v.model.position.copy(this.anchor)
    v.model.position.y += 3.2 * this.scale
    v.model.rotation.y = this.facing
    v.model.scale.setScalar(this.scale)
    const delta = c.position.clone().sub(this.anchor)
    v.yaw = Math.atan2(delta.x, delta.z) - this.facing
    v.pitch = Math.atan2(delta.y, Math.hypot(delta.x, delta.z))
    v.render(a.game, performance.now() / 1000, {
      theme: a.scene,
      reduce: a.prefs.reduce,
      see: a.see,
      parallax: a.align,
    })
    a.dirty = true
  }
  relocate() {
    if (!this.world) return
    this.blocked = true
    this.anchor = null
    this.stable = 0
    this.candidate = null
    this.a.controls.cancel()
    this.tip = '对准桌面，缓慢左右移动'
    this.buttons()
    this.a.hud()
  }
  place() {
    const hit = this.candidate
    if (!hit || this.stable < 6) {
      notify('还没找到稳定的桌面，请缓慢横移手机')
      return
    }
    const v = this.a.view
    this.anchor = new T.Vector3(hit.x, hit.y, hit.z)
    this.facing = Math.atan2(v.cam.position.x - hit.x, v.cam.position.z - hit.z) - 0.18
    this.scale = clamp(hit.distance * 0.016, 0.003, 0.014)
    this.blocked = false
    this.buttons()
    this.a.hud()
    notify('已放置，双指缩放果箱，移动手机观察')
  }
  capture() {
    const { a } = this,
      v = a.view
    if (!this.active || this.blocked || !this.feed) return
    const feed = this.feed
    const { width: w, height: h } = $('#game').getBoundingClientRect()
    const f = Math.min(devicePixelRatio, 1800 / Math.max(w, h))
    const out = canvas(w * f, h * f),
      t = out.getContext('2d')
    t.scale(f, f)
    const rw = feed.videoWidth || feed.width,
      rh = feed.videoHeight || feed.height
    const zoom = Math.max(w / rw, h / rh)
    try {
      t.drawImage(feed, (w - rw * zoom) / 2, (h - rh * zoom) / 2, rw * zoom, rh * zoom)
      v.render(a.game, performance.now() / 1000, { theme: a.scene })
      const rect = v.el.getBoundingClientRect()
      t.drawImage(v.el, rect.x, rect.y, rect.width, rect.height)
      t.drawImage($('.logo'), 16, 20, w * 0.31, (w * 0.31) / 3)
      this.shot = out.toDataURL('image/jpeg', 0.93)
      a.sheet.open(
        'cameraPhoto',
        '实景合影',
        '<img class="poster" src="' +
          this.shot +
          '" alt="实景合影预览">' +
          tip('画面可能包含真实环境和定制照片，确认后再保存到设备。') +
          btn('xrSave', '保存合影', 'primary', 'down') +
          btn('resume', '返回游戏')
      )
    } catch {
      notify('此环境无法保存实景画面，请使用系统截屏')
    }
  }
  stop() {
    if (!this.active) return
    const world = this.world
    this.generation++
    this.active = false
    this.world = false
    this.blocked = false
    clearTimeout(this.timer)
    if (world) {
      for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
        $('#view').removeEventListener(k, this.touch)
      this.tap.clear()
      try {
        window.XR8?.stop()
      } catch {}
      try {
        window.XR8?.clearCameraPipelineModules()
      } catch {}
    }
    if (this.stream) for (const tr of this.stream.getTracks()) tr.stop()
    this.stream = null
    this.feed?.remove()
    this.feed = null
    this.shot = null
    this.tools.hidden = true
    this.tools.replaceChildren()
    document.body.classList.remove('withCamera', 'tracked')
    if (world) this.a.view.restore()
    this.a.controls.cancel()
    this.a.dirty = true
    this.a.hud()
  }
}
