import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs'

const raw = new URL('../data/raw/', import.meta.url)
const out = new URL('../src/world/airports.json', import.meta.url)
const source = 'https://davidmegginson.github.io/ourairports-data/'

async function table(name) {
  const file = new URL(name, raw)
  if (!existsSync(file)) {
    mkdirSync(raw, {recursive: true})
    const r = await fetch(source + name)
    if (!r.ok) throw Error('download failed: ' + name)
    writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  }
  const text = readFileSync(file, 'utf8')
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const head = rows.shift()
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}

const num = v => v === '' || v == null ? null : Number(v)
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d
const feet = 0.3048
const hard = /^(asp|asph|con|conc|bit|pem|tar|paved|mac|pav|cement|concrete|asphalt|bitum|tarmac|sealed|b$)/i
const military = /air ?force|air ?base|\bafs\b|\bafb\b|\bnaval\b|\bnavy\b|\bins \b|\bins$|\bmilitary\b|\barmy\b|\braf\b|air station|\bab\b|cantonment/i
const south = new Set(['IN', 'PK', 'NP', 'BT', 'BD', 'LK', 'MV'])
const iaf = new Set(['VIAM', 'VISA', 'VA1K', 'VI43', 'VI57', 'VIAW', 'VIAX', 'VIBT', 'VIBY', 'VIDX', 'VIHX', 'VIPK', 'VISP', 'VIUT', 'VIUX', 'VOBR', 'VOCX', 'VOHK', 'VOSX', 'VOTJ', 'VOTX', 'VOYK', 'VECA', 'VEDX', 'VEHX', 'VEPH', 'VETZ', 'VEJT', 'VIGR', 'VIJO', 'VIJR', 'VILH', 'VISR', 'VAJM', 'VABJ', 'VAPO', 'VEBD', 'VEGK', 'VIAG', 'VIBK', 'VOGO', 'VODG', 'VA2A', 'VEPU', 'VEDH', 'VEMN', 'VICG'])

const airports = await table('airports.csv')
const runways = await table('runways.csv')
const strips = new Map()
for (const r of runways) {
  if (r.closed === '1') continue
  const a = [num(r.le_latitude_deg), num(r.le_longitude_deg), num(r.he_latitude_deg), num(r.he_longitude_deg)]
  if (a.some(v => v == null || !Number.isFinite(v))) continue
  const lat = (a[0] + a[2]) / 2 * Math.PI / 180
  const span = Math.hypot((a[2] - a[0]) * 111320, (a[3] - a[1]) * 111320 * Math.cos(lat))
  const listed = (num(r.length_ft) || 0) * feet
  if (span < 400 || span > 6500) continue
  if (listed && Math.abs(span - listed) > Math.max(300, listed * 0.3)) continue
  const width = Math.min(90, Math.max(18, (num(r.width_ft) || 100) * feet))
  const list = strips.get(r.airport_ident) || []
  list.push({span, row: [r.le_ident || '', round(a[0], 6), round(a[1], 6), r.he_ident || '', round(a[2], 6), round(a[3], 6), round(width, 1), /^(con|pem|cem)/i.test(r.surface.trim()) ? 2 : hard.test(r.surface.trim()) ? 0 : 1, r.lighted === '1' ? 1 : 0, Math.round((num(r.le_displaced_threshold_ft) || 0) * feet), Math.round((num(r.he_displaced_threshold_ft) || 0) * feet)]})
  strips.set(r.airport_ident, list)
}

const rows = []
for (const a of airports) {
  const list = strips.get(a.ident)
  if (!list) continue
  const size = a.type === 'large_airport' ? 2 : a.type === 'medium_airport' ? 1 : a.type === 'small_airport' ? 0 : -1
  if (size < 0) continue
  const longest = Math.max(...list.map(s => s.span))
  const paved = list.some(s => s.row[7] !== 1)
  const code = a.icao_code || a.gps_code || a.ident
  const mil = iaf.has(a.ident) || military.test(a.name) ? 1 : 0
  const keep = size > 0 ? longest >= 900 : south.has(a.iso_country) ? longest >= 700 : paved && longest >= 1500 || mil && longest >= 1200
  if (!keep) continue
  list.sort((p, q) => q.span - p.span)
  rows.push([code, a.iata_code || '', a.name, a.municipality || '', a.iso_country, round(num(a.latitude_deg), 5), round(num(a.longitude_deg), 5), Math.round((num(a.elevation_ft) || 0) * feet), size, mil, list.slice(0, 6).map(s => s.row)])
}
rows.sort((p, q) => q[8] - p[8] || p[0].localeCompare(q[0]))
writeFileSync(out, JSON.stringify(rows))
const india = rows.filter(r => r[4] === 'IN')
console.log(rows.length, 'airports', rows.reduce((n, r) => n + r[10].length, 0), 'runways', (JSON.stringify(rows).length / 1e6).toFixed(2), 'MB')
const kept = new Set(airports.filter(a => rows.some(r => r[2] === a.name && r[5] === round(num(a.latitude_deg), 5))).map(a => a.ident))
console.log('india', india.length, 'military', india.filter(r => r[9]).length, 'missing', [...iaf].filter(c => !kept.has(c)).join(' '))
