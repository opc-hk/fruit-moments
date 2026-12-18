import * as T from 'three'
import { COLORS, clamp } from './rules.js'
import { makeCase, release } from './crate.js'
import { fruitSkin, tex, ringTexture, shadowTexture } from './materials.js'
import { paintedPhoto } from './art.js'
const vector = (...v) => new T.Vector3(...v)
const sprite = (map, opt = {}) =>
  new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, ...opt }))
const overlay = (o) => {
  o.renderOrder = 8
  o.material.depthTest = false
  return o
}
const mesh = (geo, mat, parent) => {
  const m = new T.Mesh(geo, mat)
  parent.add(m)
  return m
}
const unit = new T.SphereGeometry(1, 40, 26)
const mark = new T.SphereGeometry(0.108, 10, 8)
const dotMaterial = new T.MeshBasicMaterial({ color: 0xffffe8 })
const vec = vector()
const none = new T.Quaternion()
const previewId = -100
function clearSkin(s) {
  s.body.uniforms.art.value.dispose()
  s.body.dispose()
  s.crown.map.dispose()
  s.crown.dispose()
}
function makeSkin(a, i, photo) {
  const map = tex(photo ? paintedPhoto(i, photo) : a.im)
  const c = tex(a.crown)
  c.colorSpace = T.SRGBColorSpace
  const crown = new T.MeshBasicMaterial({ map: c, transparent: true, depthWrite: false, alphaTest: 0.12 })
  return { body: fruitSkin(map, COLORS[i], !!photo), crown }
}
function relativeBounds(g) {
  const z = g.d / 2 + 0.58,
    x = g.w / 2 + 0.58,
    h = g.h
  const r = Math.max(1.84, g.current.r)
  let ini = []
  for (const k of [-1, 1])
    for (const a of [-1, 1]) {
      ini.push([k * x, -3.27, a * z], [k * x, h + 0.52, a * z])
      ini.push([k * (x - r - 0.57), h + 0.88 + r * 2.23, a * (z - r - 0.55)])
    }
  return ini
}
export class GameView {
  constructor(el, art) {
    const gl = el.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = new T.WebGLRenderer({ canvas: el, context: gl, alpha: true, antialias: true })
    this.gl.setClearColor(0, 0)
    this.el = el
    this.is3D = true
    this.art = art
    this.scene = new T.Scene()
    this.cam = new T.PerspectiveCamera(24, 1, 0.1, 300)
    this.model = new T.Group()
    this.scene.add(this.model)
    this.floor = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.plane = new T.PlaneGeometry(1, 1)
    this.skin = art.map((a, i) => makeSkin(a, i))
    this.orbs = new Map()
    this.shadowTex = shadowTexture()
    this.shadowMat = new T.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
    this.beam = new T.InstancedMesh(mark, dotMaterial, 70)
    this.beam.frustumCulled = false
    this.model.add(this.beam)
    this.glow = overlay(sprite(ringTexture()))
    this.model.add(this.glow)
    this.spot = mesh(
      new T.TorusGeometry(1, 0.045, 8, 56),
      new T.MeshBasicMaterial({
        color: 0xfff6de,
        depthWrite: false,
        transparent: true,
        opacity: 0.85,
      }),
      this.model
    )
    this.spot.rotation.x = Math.PI / 2
    this.spot.renderOrder = 5
    this.ghost = mesh(
      unit,
      new T.MeshBasicMaterial({ color: 0xfffcde, transparent: true, opacity: 0.21, depthWrite: false }),
      this.model
    )
    this.ghost.renderOrder = 4
    this.glow.renderOrder = 7
    this.quality = Math.min(2, devicePixelRatio || 1)
    this.reset()
    this.resize()
  }
  reset() {
    this.yaw = 0.24
    this.pitch = 0.243
    this.invalidate()
  }
  invalidate() {
    this.dirty = true
    this.angleKey = null
  }
  resize() {
    const w = this.el.clientWidth || 1,
      h = this.el.clientHeight || 1
    this.width = w
    this.height = h
    this.gl.setPixelRatio(Math.min(this.quality, Math.sqrt(2000000 / (w * h))))
    this.gl.setSize(w, h, false)
    this.invalidate()
  }
  colors(photos) {
    for (const [i, old] of this.skin.entries()) {
      const photo = photos[i]
      if (this.photos?.[i] === photo) continue
      clearSkin(old)
      this.skin[i] = makeSkin(this.art[i], i, photo)
    }
    this.photos = [...photos]
    this.invalidate()
  }
  orbit(dx, dy) {
    this.yaw -= dx * 0.009
    this.pitch = clamp(this.pitch + dy * 0.007, 0.085, 1.22)
    this.invalidate()
  }
  project(p) {
    vec.set(p.x, p.y, p.z).applyMatrix4(this.model.matrixWorld).project(this.cam)
    return { x: (vec.x + 1) * this.width * 0.5, y: (1 - vec.y) * this.height * 0.5, z: vec.z }
  }
  frame(g) {
    const key = [
      g.w,
      g.h,
      g.d,
      this.yaw,
      this.pitch,
      this.width,
      this.height,
      g.rules.puzzle ? g.state.highLevel : '',
    ].join('/')
    if (key === this.angleKey) return
    this.angleKey = key
    const cam = this.cam
    const mid = vector(0, g.h * 0.52, 0),
      a = this.yaw,
      b = this.pitch
    const dist = (g.h + 8) * 2.65
    cam.position
      .set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b))
      .multiplyScalar(dist)
      .add(mid)
    cam.lookAt(mid)
    cam.aspect = this.width / this.height
    cam.zoom = 1
    cam.fov = 24
    cam.clearViewOffset()
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const points = relativeBounds(g).map((v) => vector(...v).project(cam))
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y)
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys)
    cam.zoom = Math.min(1.89 / (maxX - minX), 1.926 / (maxY - minY))
    const ox = ((maxX + minX) * cam.zoom) / 4,
      oy = (-(maxY + minY) * cam.zoom) / 4
    cam.setViewOffset(this.width, this.height, ox * this.width, oy * this.height, this.width, this.height)
    cam.updateProjectionMatrix()
  }
  syncCase(g, theme) {
    const k = [g.w, g.d, g.h, g.line, theme].join('/')
    if (this.shellKey !== k) {
      if (this.shell) release(this.shell)
      this.shell = makeCase(g, theme)
      this.model.add(this.shell)
      this.shellKey = k
    }
    const visible = g.rules.puzzle || g.height() >= g.line * 0.74
    this.shell.band.visible = visible
    this.shell.band.material.color.setHex(g.state.danger ? 0xff1534 : 0xff5037)
  }
  orb(b, alive, reduce, fade = 1) {
    let o = this.orbs.get(b.id)
    if (!o) {
      const group = new T.Group()
      this.model.add(group)
      const sphere = mesh(unit, this.skin[b.l].body, group)
      const crown = mesh(this.plane, this.skin[b.l].crown, group)
      crown.scale.setScalar(2.6)
      crown.position.z = 0.055
      crown.renderOrder = 1
      const shadow = mesh(this.floor, this.shadowMat, this.model)
      shadow.renderOrder = -1
      o = { group, sphere, crown, shadow }
      this.orbs.set(b.id, o)
    }
    alive.add(b.id)
    const { group, sphere, crown, shadow } = o
    sphere.material = this.skin[b.l].body
    crown.material = this.skin[b.l].crown
    if (fade < 1) {
      if (!o.faded || o.faded.level !== b.l || o.faded.src !== sphere.material) {
        o.faded?.mat.dispose()
        const mat = sphere.material.clone()
        mat.uniforms.art.value.dispose()
        mat.uniforms.art.value = sphere.material.uniforms.art.value
        mat.uniforms.fade.value = 0.19
        mat.transparent = true
        mat.depthWrite = false
        o.faded = { level: b.l, mat, src: sphere.material }
      }
      sphere.material = o.faded.mat
    }
    crown.visible = fade === 1
    group.position.set(b.x, b.y, b.z)
    group.quaternion.copy(this.viewRotation)
    group.rotateZ((b.angle || 0) + (b.id === previewId ? 0 : Math.sin(b.id * 3.88) * 0.085))
    const bob = reduce || b.age > 0.38 ? 0 : Math.sin(b.age * 18) * Math.exp(-b.age * 8) * 0.23
    const radius = b.r * (b.id === previewId ? 1.07 : 1)
    group.scale.set(radius * (1 + bob), radius * (1 - bob), radius)
    shadow.visible = b.y - b.r < b.r * 1.25 && fade === 1
    if (shadow.visible) {
      shadow.position.set(b.x, 0.152, b.z)
      shadow.scale.setScalar(b.r * 2.6)
    }
  }
  sync(g, time, { theme = 'room', reduce = false, see = false, parallax = null } = {}) {
    this.syncCase(g, theme)
    this.viewRotation ??= new T.Quaternion()
    this.viewRotation.copy(this.model.quaternion).invert().multiply(this.cam.quaternion)
    const live = new Set()
    const s = g.state
    const cur = g.current,
      aim = g.predict(s.aimX, s.aimZ)
    const ready = g.canPlay && !parallax
    for (const b of g.balls) {
      const near = (b.x - aim.x) * Math.sin(this.yaw) + (b.z - aim.z) * Math.cos(this.yaw)
      this.orb(b, live, reduce, see && near > 0.32 && b !== aim.target ? 0.19 : 1)
    }
    this.beam.visible = ready
    this.glow.visible = ready && !!aim.match
    this.spot.visible = ready && !aim.match
    this.ghost.visible = false
    if (ready) {
      const bob = reduce ? 0 : Math.sin(time * 3.9) * 0.11
      const y = Math.max(g.h + 0.82 + cur.r, g.height() + cur.r + 0.4) + bob
      this.orb({ ...cur, x: aim.x, y, z: aim.z, angle: bob * 0.19, id: previewId, age: 1 }, live, reduce)
      const mat = new T.Matrix4()
      const start = aim.match ? aim.target.y + aim.target.r : aim.y - cur.r
      let i = 0
      for (let b = y - cur.r - 0.34; b > start + 0.25 && i < 70; b -= 0.61) {
        this.beam.setMatrixAt(i++, mat.makeTranslation(aim.x, b, aim.z))
      }
      this.beam.count = i
      this.beam.instanceMatrix.needsUpdate = true
      if (aim.match) {
        const b = aim.target
        this.glow.position.set(b.x, b.y, b.z)
        this.glow.scale.setScalar(b.r * (2.72 + bob * 0.35))
      } else {
        this.spot.position.set(aim.x, aim.y - cur.r * 0.81, aim.z)
        this.spot.scale.setScalar(cur.r * 0.79)
      }
    }
    if (parallax) {
      const { x, y, z, r } = parallax
      this.ghost.visible = true
      this.ghost.position.set(x, y, z)
      this.ghost.scale.setScalar(r)
      this.glow.visible = true
      this.glow.position.set(x, y, z)
      this.glow.scale.setScalar(r * 2.68)
    }
    for (const [id, o] of this.orbs)
      if (!live.has(id)) {
        o.group.removeFromParent()
        o.shadow.removeFromParent()
        o.faded?.mat.dispose()
        this.orbs.delete(id)
      }
  }
  render(g, t, opt) {
    if (!this.ar) this.frame(g)
    this.sync(g, t, opt)
    this.gl.render(this.scene, this.cam)
    this.dirty = false
  }
  restore() {
    this.ar = false
    this.model.position.set(0, 0, 0)
    this.model.scale.setScalar(1)
    this.model.quaternion.copy(none)
    this.model.visible = true
    this.gl.autoClear = true
    this.reset()
    this.resize()
  }
}
