import atlasUrl from '../assets/fruit.webp'
import { COLORS } from './rules.js'
import { canvas, picture } from './canvas.js'
export { canvas, picture }
// Measured centres and radii of the nine illustrations in the original atlas.
const rects = [
  [207, 250, 171, 165, 223],
  [624, 249, 175, 171, 209],
  [1038, 244, 179, 170, 218],
  [206, 646, 175, 173, 216],
  [621, 642, 180, 173, 206],
  [1035, 644, 183, 178, 201],
  [211, 1058, 181, 177, 211],
  [617, 1057, 180, 178, 208],
  [1035, 1055, 184, 179, 217],
]
export function paintedPhoto(l, photo) {
  const c = canvas(416),
    t = c.getContext('2d')
  t.fillStyle = COLORS[l]
  t.beginPath()
  t.arc(208, 208, 163, 0, Math.PI * 2)
  t.fill()
  t.fillStyle = '#fff8d9'
  t.beginPath()
  t.arc(208, 208, 151, 0, Math.PI * 2)
  t.fill()
  t.beginPath()
  t.arc(208, 208, 143, 0, Math.PI * 2)
  t.clip()
  t.drawImage(photo, 65, 65, 286, 286)
  return c
}
export async function loadArt() {
  const src = await picture(atlasUrl)
  return rects.map(([x, y, w, h, up], l) => {
    const im = canvas(416),
      t = im.getContext('2d'),
      top = 208 - (up * 160) / h
    const sx = x - w * 1.08,
      sy = y - up
    t.drawImage(src, sx, sy, w * 2.16, h * 1.04 + up, 35.2, top, 345.6, 374.4 - top)
    // Clean the boundary of each individual cut-out, keeping the crown.
    t.globalCompositeOperation = 'destination-in'
    t.beginPath()
    t.arc(208, 208, 165, 0, Math.PI * 2)
    t.rect(54, 0, 312, 119)
    t.fill()
    const crown = canvas(416),
      ctx = crown.getContext('2d')
    ctx.drawImage(im, 0, 0)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(208, 208, 155, 0, Math.PI * 2)
    ctx.fill()
    ctx.clearRect(0, 128, 416, 288)
    if (l === 4) ctx.clearRect(0, 0, 416, 416)
    return { im, crown, icon: im.toDataURL('image/webp', 0.87) }
  })
}
export function drawIcon(t, art, l, x, y, r) {
  const s = r * 1.3
  t.drawImage(art[l].im, x - s, y - s, s * 2, s * 2)
}
export function gradient(stops) {
  const c = canvas(192),
    t = c.getContext('2d')
  const g = t.createRadialGradient(96, 96, 0, 96, 96, 96)
  for (const [k, col] of stops) g.addColorStop(k, col)
  t.fillStyle = g
  t.fillRect(0, 0, 192, 192)
  return c
}
