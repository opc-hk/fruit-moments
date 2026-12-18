import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lacquer, glass, contactTexture } from './materials.js'
const finishes = {
  room: ['#ff714d', '#a6eddd'],
  sea: ['#15a49d', '#ffdf87'],
  space: ['#8363df', '#87e6ff'],
  neon: ['#ff5289', '#9affdf'],
  wood: ['#bd7241', '#abe6a6'],
  ocean: ['#4ba9e8', '#daffff'],
  gold: ['#ffa314', '#fff4bd'],
}
export function release(group) {
  const mats = new Set()
  group.traverse((o) => {
    o.geometry?.dispose()
    if (o.material) mats.add(o.material)
  })
  for (const m of mats) {
    m.map?.dispose()
    m.dispose()
  }
  group.removeFromParent()
}
export function makeCase(g, theme) {
  const root = new T.Group()
  const [primary, mint] = finishes[theme] || finishes.room
  const gold = '#ffb313',
    milk = '#fff1c9',
    white = '#fffdf6',
    deep = '#bd4518'
  const w = g.w,
    d = g.d,
    h = g.h,
    x = w / 2 + 0.075,
    z = d / 2 + 0.075
  const parts = new Map()
  function lump(color, geom, u, v, t) {
    if (!parts.has(color)) parts.set(color, [])
    let geo = geom.index ? geom.toNonIndexed() : geom
    geo.translate(u, v, t)
    parts.get(color).push(geo)
  }
  function beam(col, u, v, t, a, b, c, r = 0.11) {
    lump(col, new RoundedBoxGeometry(a, b, c, 2, Math.min(r, a / 2, b / 2, c / 2)), u, v, t)
  }
  function oval(col, u, v, t, a, b, c) {
    lump(col, new T.SphereGeometry(1, 22, 14).scale(a, b, c), u, v, t)
  }
  function medallion() {
    const shape = new T.Shape()
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 - (i * Math.PI) / 5,
        r = i % 2 ? 0.38 : 0.71
      shape[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a))
    }
    shape.closePath()
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.075,
      bevelSize: 0.075,
      bevelSegments: 4,
    })
    lump(gold, geo, 0, -1.34, z + 0.79)
  }
  // The rounded base hides the lower edge of the clear shell.
  beam(deep, 0, -2.17, 0, w + 0.86, 0.46, d + 0.82, 0.21)
  beam(primary, 0, -1.35, 0, w + 1.16, 2.25, d + 1.16, 0.66)
  beam(milk, 0, -0.31, 0, w + 1.12, 0.23, d + 1.15)
  beam(mint, 0, -0.13, 0, w + 1.05, 0.48, d + 1.12, 0.23)
  beam('#d6af7c', 0, 0.03, 0, w - 0.07, 0.22, d - 0.08, 0.11)
  beam(milk, 0, -1.31, z + 0.49, 4.5, 1.82, 0.7, 0.35)
  medallion()
  const glazing = glass()
  const panels = []
  const pane = (a, b, u, t, angle) => {
    const geo = new T.PlaneGeometry(a, b).rotateY(angle).translate(u, h / 2, t)
    panels.push(geo)
  }
  for (const sx of [1, -1]) {
    pane(w, h, 0, z * sx, 0)
    pane(d, h, x * sx, 0, Math.PI / 2)
    beam(white, 0, h, z * sx, w, 0.096, 0.102, 0.04)
    beam('#f7c49b', 0, h - 0.1, z * sx, w, 0.072, 0.068, 0.026)
    beam(mint, x * sx, h, 0, 0.48, 0.38, d + 0.22, 0.18)
    beam(white, x * sx, h + 0.145, 0, 0.165, 0.14, d - 0.6, 0.06)
    oval(mint, sx * 3.51, -1.31, z + 0.51, 0.45, 0.45, 0.27)
    for (const sz of [1, -1]) {
      oval(mint, sx * (x - 0.9), -2.5, sz * (z - 0.95), 0.97, 0.72, 0.97)
      beam(mint, x * sx, h / 2, z * sz, 0.32, h, 0.37, 0.15)
      beam(white, (x + 0.13) * sx, h / 2, (z + 0.13) * sz, 0.09, h, 0.09, 0.04)
      beam(white, (x - 0.15) * sx, h / 2, (z + 0.12) * sz, 0.065, h, 0.06, 0.03)
      beam(primary, x * sx, h - 0.54, z * sz, 0.72, 1.73, 0.71, 0.29)
      beam(primary, x * sx, h + 0.01, (z - 0.44) * sz, 0.72, 0.66, 1.36, 0.3)
      beam(milk, (x + 0.22) * sx, h - 0.54, (z + 0.24) * sz, 0.067, 1, 0.06, 0.03)
    }
  }
  for (const [col, list] of parts) {
    const geo = mergeGeometries(list)
    root.add(new T.Mesh(geo, lacquer(col, col === '#d6af7c' ? 0.025 : col === white ? 0.45 : 0.83)))
    for (const o of list) o.dispose()
  }
  const surface = new T.Mesh(mergeGeometries(panels), glazing)
  surface.renderOrder = 3
  root.add(surface)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(w * 1.53, d * 1.65),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      map: contactTexture(),
    })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0.35, -3.18, 0.08)
  shadow.renderOrder = -9
  root.add(shadow)
  const pts = [
    [-x, z],
    [x, z],
    [x, -z],
    [-x, -z],
    [-x, z],
  ].map(([a, b]) => new T.Vector3(a, g.line, b))
  const band = new T.Line(
    new T.BufferGeometry().setFromPoints(pts),
    new T.LineDashedMaterial({
      color: 0xff4933,
      dashSize: 0.47,
      gapSize: 0.31,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    })
  )
  band.computeLineDistances()
  root.add(band)
  root.band = band
  return root
}
