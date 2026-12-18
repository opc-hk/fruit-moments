import { readFile, writeFile, cp, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
const read = (path) => readFile(path, 'utf8')
const files = (await readdir('docs/assets')).sort()
const html = await read('docs/index.html')
const version = createHash('sha256')
  .update(html + files.join(' '))
  .digest('hex')
  .slice(0, 12)
const licenses = [
  ['three', 'LICENSE'],
  ['@dimforge/rapier3d-compat', 'LICENSE'],
  ['qrcode', 'license'],
  ['dijkstrajs', 'LICENSE.md'],
  ['pngjs', 'LICENSE'],
  ['@8thwall/engine-binary', 'LICENSE'],
]
const bundle = []
for (const [packageName, file] of licenses) {
  const base = 'node_modules/' + packageName + '/'
  const info = JSON.parse(await read(base + 'package.json'))
  bundle.push(packageName + ' ' + info.version + '\n' + (await read(base + file)))
}
await writeFile('docs/licenses.txt', bundle.join('\n\n-----------------------------------\n\n'))
await writeFile('docs/.nojekyll', '')
await cp('node_modules/@8thwall/engine-binary/dist', 'docs/xr', { recursive: true })
const core = ['index.html', 'licenses.txt', ...files.map((f) => 'assets/' + f)]
const worker = (await read('tools/worker.js'))
  .replace('__BUILD__', version)
  .replace('/*STATIC_FILES*/[]', JSON.stringify(core))
await writeFile('docs/sw.js', worker)
let warm = 0
for (const file of files.filter(
  (f) => html.includes('assets/' + f) || f.startsWith('room-') || f.startsWith('fruit-')
)) {
  const data = await readFile('docs/assets/' + file)
  warm += /\.(js|css)$/.test(file) ? gzipSync(data, { level: 9 }).byteLength : data.byteLength
}
console.log(
  'Static build',
  version,
  '· estimated initial compressed assets',
  Math.round(warm / 1024),
  'KiB'
)
