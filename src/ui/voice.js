const plain = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

export const voiceKey = plain

export function voicePack(url) {
  let index = null, data = null, base = 0, longest = 1, played = 0
  const cache = new Map(), live = new Set(), chains = new WeakMap()

  if (url && typeof fetch === 'function') {
    fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(buf => {
      const n = new DataView(buf).getUint32(0, true)
      const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))
      for (const v in meta.c) for (const k in meta.c[v]) longest = Math.max(longest, k.split(' ').length)
      base = 4 + n
      data = buf
      index = meta
    }).catch(() => {})
  }

  function plan(voice, text) {
    const set = index && index.c[voice]
    if (!set) return null
    const words = [], gap = []
    for (const m of text.replace(/['’]/g, '').matchAll(/([A-Za-z0-9]+)|([^A-Za-z0-9]+)/g)) {
      if (m[1]) { words.push(m[1].toLowerCase()); gap.push(0) }
      else if (words.length) gap[words.length - 1] = /[.!?]/.test(m[2]) ? 2 : /[,;:·—-]\s|[,;:·—]/.test(m[2]) ? 1 : gap[words.length - 1]
    }
    const n = words.length
    if (!n) return null
    const cost = new Float64Array(n + 1).fill(Infinity), take = new Int16Array(n)
    cost[n] = 0
    for (let i = n - 1; i >= 0; i--) {
      for (let len = Math.min(longest, n - i); len >= 1; len--) {
        if (cost[i + len] === Infinity) continue
        const key = words.slice(i, i + len).join(' ')
        if (!set[key]) continue
        const c = 1 + cost[i + len] + (i + len < n && !gap[i + len - 1] ? 0.6 : 0)
        if (c < cost[i]) { cost[i] = c; take[i] = len }
      }
    }
    if (cost[0] === Infinity) return null
    const seq = []
    for (let i = 0; i < n; i += take[i]) seq.push({key: words.slice(i, i + take[i]).join(' '), pause: [0.02, 0.11, 0.26][gap[i + take[i] - 1]]})
    return seq
  }

  function decode(ctx, voice, key) {
    const e = index.c[voice][key], spot = Array.isArray(e[0]) ? e[Math.random() * e.length | 0] : e, id = voice + '|' + key + '|' + spot[0]
    let p = cache.get(id)
    if (!p) {
      p = new Promise((yes, no) => { try { const r = ctx.decodeAudioData(data.slice(base + spot[0], base + spot[0] + spot[1]), yes, no); if (r && r.catch) r.catch(no) } catch (err) { no(err) } })
      p.catch(() => cache.delete(id))
      cache.set(id, p)
    }
    return p
  }

  function chain(ctx, kind) {
    let all = chains.get(ctx)
    if (!all) chains.set(ctx, all = {})
    if (all[kind]) return all[kind]
    const input = ctx.createGain(), out = ctx.createGain()
    if (kind === 'radio') {
      const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), mid = ctx.createBiquadFilter(), drive = ctx.createWaveShaper(), squash = ctx.createDynamicsCompressor()
      hp.type = 'highpass'; hp.frequency.value = 340; hp.Q.value = 0.8
      lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = 0.9
      mid.type = 'peaking'; mid.frequency.value = 1700; mid.Q.value = 0.9; mid.gain.value = 6
      const curve = new Float32Array(1024)
      for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 3.2) / Math.tanh(3.2) }
      drive.curve = curve
      squash.threshold.value = -22; squash.ratio.value = 7; squash.attack.value = 0.004; squash.release.value = 0.12
      input.gain.value = 1.5
      out.gain.value = 0.62
      input.connect(hp).connect(lp).connect(mid).connect(drive).connect(squash).connect(out)
    } else {
      const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter()
      hp.type = 'highpass'; hp.frequency.value = 190
      lp.type = 'lowpass'; lp.frequency.value = 5600
      out.gain.value = 0.85
      input.connect(hp).connect(lp).connect(out)
    }
    out.connect(ctx.destination)
    return all[kind] = input
  }

  function play(ctx, voice, seq, o = {}) {
    const job = {off: false, nodes: [], timer: 0}
    const end = ok => { if (job.off) return; job.off = true; clearTimeout(job.timer); live.delete(job); o.onend && o.onend(ok) }
    job.stop = () => { if (job.off) return; job.off = true; clearTimeout(job.timer); live.delete(job); for (const s of job.nodes) { try { s.stop() } catch {} } o.onstop && o.onstop() }
    live.add(job)
    played++
    Promise.all(seq.map(s => decode(ctx, voice, s.key))).then(list => {
      if (job.off) return
      const rate = Math.max(0.9, Math.min(1.16, o.rate || 1)), into = chain(ctx, o.radio ? 'radio' : 'cabin')
      let t = ctx.currentTime + 0.03
      list.forEach((buf, i) => {
        const src = ctx.createBufferSource()
        src.buffer = buf
        src.playbackRate.value = rate
        src.connect(into)
        src.start(t)
        job.nodes.push(src)
        t += buf.duration / rate + seq[i].pause
      })
      job.timer = setTimeout(() => end(true), Math.max(60, (t - ctx.currentTime) * 1000 - 40))
    }).catch(() => end(false))
    return job
  }

  return {
    plan, play,
    stop() { for (const j of [...live]) j.stop() },
    get ready() { return !!index },
    get played() { return played },
    get voices() { return index ? Object.keys(index.c) : [] }
  }
}
