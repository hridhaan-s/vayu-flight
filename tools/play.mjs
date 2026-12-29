import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const out = process.env.SHOTS || '.shots/'
const steps = process.argv.slice(2)
const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', args: ['--enable-gpu', '--use-angle=gl', '--ozone-platform=x11', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio']})
const errors = []
try {
  const page = await browser.newPage({viewport: {width: Number(process.env.W || 1366), height: Number(process.env.H || 768)}, deviceScaleFactor: Number(process.env.DPR || 1), hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH})
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 300)) })
  await page.goto(process.env.URL || pathToFileURL(process.env.PAGE || 'build/dev.html').href)
  await page.waitForTimeout(700)
  const info = () => page.evaluate(() => {
    const s = window.vayu.sim, e = window.vayu.earth
    return JSON.stringify({state: window.vayu.state, kmh: Math.round(s.cas * 3.6), alt: Math.round(s.pos.y), agl: +s.agl.toFixed(1), g: +s.nz.toFixed(2), alpha: +(s.alpha * 57.3).toFixed(1), wow: s.wow, crashed: s.crashed && s.crashed.kind + '/' + s.crashed.part, damaged: s.damaged, x: Math.round(s.pos.x), z: Math.round(s.pos.z), earth: e && e.stats})
  })
  const fps = () => page.evaluate(() => new Promise(r => { let s = performance.now(), n = 0, worst = 0, last = s; const loop = t => { n++; worst = Math.max(worst, t - last); last = t; if (t - s < 2000) requestAnimationFrame(loop); else r(Math.round(n * 1000 / (t - s)) + ' fps, worst frame ' + Math.round(worst) + ' ms') }; requestAnimationFrame(loop) }))
  for (const step of steps) {
    const [cmd, a, b] = step.split(':')
    if (cmd === 'fly') { await page.click('#fly'); for (let i = 0; i < 160; i++) { await page.waitForTimeout(250); if (await page.evaluate(() => window.vayu.state === 'air')) break } await page.waitForTimeout(400) }
    else if (cmd === 'map') {
      await page.evaluate(() => (window.vayu.state === 'home' ? document.querySelector('#planner') : document.querySelector('#tele')).click())
      await page.waitForTimeout(1200)
      await page.fill('.planner input', a)
      await page.waitForTimeout(400)
      if (/^-?[\d.]+,-?[\d.]+$/.test(a)) await page.press('.planner input', 'Enter')
      else await page.locator('#choices button').first().click()
      await page.waitForTimeout(600)
      const t0 = Date.now()
      await page.click('#' + (b || 'ground'))
      for (let i = 0; i < 100; i++) { await page.waitForTimeout(250); if (await page.evaluate(() => window.vayu.state === 'air')) break }
      console.log('map ready in', Date.now() - t0, 'ms')
    }
    else if (cmd === 'spy') { const v = step.slice(4); await page.evaluate(v => { window.vayu.spy = v === 'off' ? null : v.split(',').map(Number) }, v) }
    else if (cmd === 'click') await page.click(step.slice(6))
    else if (cmd === 'type') { await page.fill('.planner input', a); await page.waitForTimeout(500) }
    else if (cmd === 'wait') await page.waitForTimeout(Number(a))
    else if (cmd === 'shot') await page.screenshot({path: out + a + '.jpg', quality: 84})
    else if (cmd === 'clip') { const [x, y, width, height] = b.split(',').map(Number); await page.screenshot({path: out + a + '.png', clip: {x, y, width, height}}) }
    else if (cmd === 'drag') { const [x1, y1, x2, y2] = a.split(',').map(Number); await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, {steps: 8}); await page.waitForTimeout(Number(b || 300)); if (!step.endsWith(':hold')) await page.mouse.up() }
    else if (cmd === 'release') await page.mouse.up()
    else if (cmd === 'tap') { const [x, y] = a.split(',').map(Number); await page.mouse.click(x, y) }
    else if (cmd === 'down') await page.keyboard.down(a)
    else if (cmd === 'up') await page.keyboard.up(a)
    else if (cmd === 'press') await page.keyboard.press(a)
    else if (cmd === 'look') {
      await page.mouse.move(683, 300)
      await page.mouse.down({button: 'right'})
      await page.mouse.move(683 + Number(a), 300 + Number(b || 0), {steps: 6})
      await page.mouse.up({button: 'right'})
    }
    else if (cmd === 'info') console.log(await info())
    else if (cmd === 'fps') console.log(await fps())
    else if (cmd === 'eval') console.log(JSON.stringify(await page.evaluate(step.slice(5))))
    else if (cmd === 'until') {
      const limit = Number(step.slice(step.lastIndexOf(':') + 1)), code = step.slice(6, step.lastIndexOf(':')), t0 = Date.now()
      while (Date.now() - t0 < limit && !(await page.evaluate(code))) await page.waitForTimeout(100)
      console.log('until', code, Date.now() - t0, 'ms')
    }
    else console.log('unknown step', step)
  }
  console.log(errors.length ? errors.slice(0, 10) : 'no page errors')
} finally { await browser.close() }
