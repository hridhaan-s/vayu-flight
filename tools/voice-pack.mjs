import fs from 'node:fs'
import path from 'node:path'

const root = process.env.VOICE ? path.resolve(process.env.VOICE) : new URL('../voice/', import.meta.url).pathname
const out = process.argv[2] || 'voice.pack'
const index = {v: 1, c: {}}, parts = []
let at = 0, clips = 0

if (fs.existsSync(root)) for (const voice of fs.readdirSync(root).sort()) {
  const list = path.join(root, voice, 'index.json')
  if (!fs.existsSync(list)) continue
  const map = JSON.parse(fs.readFileSync(list, 'utf8')), set = {}
  for (const key of Object.keys(map).sort()) {
    const spots = []
    for (const file of [].concat(map[key])) {
      const full = path.join(root, voice, file)
      if (!fs.existsSync(full)) continue
      const bytes = fs.readFileSync(full)
      spots.push([at, bytes.length])
      parts.push(bytes)
      at += bytes.length
      clips++
    }
    if (spots.length) set[key] = spots.length > 1 ? spots : spots[0]
  }
  if (Object.keys(set).length) index.c[voice] = set
}

if (!clips) {
  if (fs.existsSync(out)) fs.rmSync(out)
  process.exit(0)
}
const head = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4)
size.writeUInt32LE(head.length)
fs.mkdirSync(path.dirname(path.resolve(out)), {recursive: true})
fs.writeFileSync(out, Buffer.concat([size, head, ...parts]))
if (process.argv[3] === 'report') console.log(clips + ' clips, ' + Object.keys(index.c).join(' ') + ', ' + Math.round((4 + head.length + at) / 1024) + ' KB')
