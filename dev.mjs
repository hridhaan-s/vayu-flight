import {createServer} from 'node:http'
import {readFileSync, statSync, appendFileSync, existsSync} from 'node:fs'

const host = '127.0.0.1'
const port = Number(process.env.PORT || 8790)
const page = new URL('VAYU.html', import.meta.url)
const notes = new URL('notes.json', import.meta.url)
const pack = new URL('voice.pack', import.meta.url)
const log = process.env.VAYU_LOG || '/tmp/vayu-live.log'
const version = () => Math.round(statSync(page).mtimeMs).toString()
let polled = 0

const client = stamp => `<script>
(() => {
  const stamp = '${stamp}'
  const post = data => { try { navigator.sendBeacon('/log', JSON.stringify(data)) } catch {} }
  addEventListener('error', e => post({t: 'error', m: e.message, at: (e.filename || '').split('/').pop() + ':' + e.lineno}))
  addEventListener('unhandledrejection', e => post({t: 'reject', m: String(e.reason && e.reason.message || e.reason)}))
  const voices = () => { try { const v = speechSynthesis.getVoices(); if (v.length) { post({t: 'voices', v: v.filter(x => /^(en|hi)/i.test(x.lang)).map(x => x.name + '|' + x.lang + '|' + (x.localService ? 'local' : 'net')).slice(0, 60)}); speechSynthesis.onvoiceschanged = null } } catch {} }
  try { speechSynthesis.onvoiceschanged = voices; setTimeout(voices, 1500) } catch {}
  let frames = 0, since = performance.now()
  const count = now => {
    frames++
    if (now - since > 5000) {
      const c = document.querySelector('canvas')
      post({t: 'fps', v: Math.round(frames * 1000 / (now - since)), w: c && c.width, h: c && c.height, flying: !!document.querySelector('main')?.hidden, ...(window.vayu && window.vayu.brief ? window.vayu.brief() : {})})
      frames = 0; since = now
    }
    requestAnimationFrame(count)
  }
  requestAnimationFrame(count)
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:14px;top:50%;transform:translateY(-50%);z-index:60;display:flex;flex-direction:column;gap:6px;max-width:300px;pointer-events:none;font:13px/1.35 system-ui,sans-serif'
  const chip = (text, color) => {
    const el = document.createElement('div')
    el.textContent = text
    el.style.cssText = 'pointer-events:auto;cursor:pointer;background:#0b0f14e6;color:#e9eef2;border:1px solid ' + color + ';border-left:3px solid ' + color + ';padding:8px 11px;border-radius:6px'
    el.onclick = () => el.remove()
    box.append(el)
    return el
  }
  const show = async () => {
    try {
      const list = await (await fetch('/notes')).json()
      const seen = Number(localStorage.vayuSeen || 0)
      const fresh = list.filter(n => n.id > seen)
      if (!fresh.length) return
      document.body.append(box)
      chip('JUST LANDED', '#ffb347').style.fontWeight = '700'
      for (const n of fresh.slice(-6)) chip(n.text, '#3d4b57')
      localStorage.vayuSeen = Math.max(...list.map(n => n.id))
      setTimeout(() => box.remove(), 30000)
    } catch {}
  }
  show()
  const update = document.createElement('button')
  update.textContent = 'New build ready · click to reload'
  update.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);background:#ffb347;color:#0b1016;border:0;border-radius:6px;padding:9px 16px;font:600 14px system-ui,sans-serif;z-index:70;cursor:pointer'
  update.onclick = () => location.reload()
  setInterval(async () => {
    try {
      if ((await (await fetch('/version')).text()) === stamp) return
      const menu = document.querySelector('main')
      const dialog = document.querySelector('dialog')
      if (menu && !menu.hidden && !(dialog && dialog.open)) location.reload()
      else if (!update.isConnected) document.body.append(update)
    } catch {}
  }, 1500)
})()
</script>`

createServer((req, res) => {
  if (req.headers.host !== host + ':' + port) { res.writeHead(403); res.end(); return }
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'POST' && req.url === '/log') {
    let body = ''
    req.on('data', c => { if (body.length < 4000) body += c })
    req.on('end', () => { try { appendFileSync(log, new Date().toISOString().slice(11, 19) + ' ' + body + '\n') } catch {} res.end() })
    return
  }
  if (req.method !== 'GET') { res.writeHead(405); res.end(); return }
  if (req.url === '/version') {
    if (Date.now() - polled > 60000) { polled = Date.now(); try { appendFileSync(log, new Date().toISOString().slice(11, 19) + ' {"t":"open"}\n') } catch {} }
    res.end(version())
    return
  }
  if (req.url === '/notes') {
    res.setHeader('Content-Type', 'application/json')
    res.end(existsSync(notes) ? readFileSync(notes) : '[]')
    return
  }
  if (/^\/radio\/now\?chan=\d{1,3}$/.test(req.url)) {
    fetch('https://api.radioparadise.com/api/now_playing' + req.url.slice(10), {signal: AbortSignal.timeout(6000)}).then(r => r.text()).then(t => { res.setHeader('Content-Type', 'application/json'); res.end(t) }).catch(() => { res.writeHead(502); res.end() })
    return
  }
  if (req.url === '/voice.pack' && existsSync(pack)) {
    res.setHeader('Content-Type', 'application/octet-stream')
    res.end(readFileSync(pack))
    return
  }
  if (req.url !== '/') { res.writeHead(404); res.end(); return }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end(readFileSync(page, 'utf8') + client(version()))
}).listen(port, host, () => console.log('live at http://' + host + ':' + port))
