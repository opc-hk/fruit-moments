export const canvas = (w, h = w) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export async function picture(url) {
  const im = new Image()
  await new Promise((yes, no) => {
    im.onload = yes
    im.onerror = () => no(Error('图片未能打开，请换一张 JPG 或 PNG 图片'))
    im.src = url
  })
  return im
}
export function roundPath(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
