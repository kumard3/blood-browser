import { spawn } from 'node:child_process'; import { chromium } from 'playwright-core'
const [, , HOME, base, rounds, ...bins] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)); let port = +base
const all = {}
for (let r = 0; r < +rounds; r++) for (const BIN of r % 2 ? bins.slice().reverse() : bins) {
  const CH = /chrome/i.test(BIN), pt = port++
  const p = spawn(BIN, CH ? ['--headless=new', '--no-first-run', `--remote-debugging-port=${pt}`, `--user-data-dir=/tmp/bbx-ch${pt}`] : ['serve', '--cdp', `--port=${pt}`], { env: { HOME, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true })
  try {
    let b; for (let j = 0; !b && j < 20; j++) { await sleep(300); b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 5000 }).catch(() => null) }
    const pg = await (await b.newContext()).newPage(), t0 = performance.now()
    await pg.setContent('<p id=t>Hello 🔥</p>'); await pg.evaluate(() => t.offsetWidth); const t1 = performance.now()
    await pg.screenshot(); const t2 = performance.now(); await pg.screenshot(); const t3 = performance.now()
    ;(all[BIN.split('/').pop()] ??= []).push([t1 - t0, t2 - t1, t3 - t2].map(Math.round))
  } catch (e) { console.log('FAIL', BIN.split('/').pop(), String(e.message).split('\n')[0]) }
  try { process.kill(-p.pid, 'SIGKILL') } catch {}
}
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1]
for (const k in all) ['layout', 'first picture', 'second picture'].forEach((n, i) => { const v = all[k].map(x => x[i]); console.log(k.padEnd(14), n.padEnd(15), `median ${med(v)} ms (${v.join(' ')})`) })
process.exit(0)
