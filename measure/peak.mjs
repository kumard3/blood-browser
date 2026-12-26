import { spawn, execSync } from 'node:child_process'; import { chromium } from 'playwright-core'
const [, , HOME, base, rounds, ...bins] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)); let port = +base
const all = {}, mb = (n, u) => Math.round(u === 'GB' ? n * 1024 : u === 'KB' ? n / 1024 : +n)
for (let r = 0; r < +rounds; r++) for (const BIN of bins) for (const paint of [false, true]) {
  const CH = /chrome/i.test(BIN), pt = port++
  const p = spawn(BIN, CH ? ['--headless=new', '--no-first-run', `--remote-debugging-port=${pt}`, `--user-data-dir=/tmp/bbx-ch${pt}`] : ['serve', '--cdp', `--port=${pt}`], { env: { HOME, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true })
  try {
    let b; for (let j = 0; !b && j < 20; j++) { await sleep(300); b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 5000 }).catch(() => null) }
    const pg = await (await b.newContext()).newPage(); await pg.setContent('<p id=t>Hello 🔥</p>'); await pg.evaluate(() => t.offsetWidth); if (paint) await pg.screenshot(); await sleep(500)
    const pids = execSync('ps -axo pid=,pgid=,command=').toString().trim().split('\n').filter(l => !CH || l.includes('--type=renderer')).map(l => l.trim().split(/\s+/)).filter(x => +x[1] === p.pid).map(x => x[0])
    const seen = pids.map(id => { const o = execSync(`sudo -n footprint ${id} 2>/dev/null || footprint ${id}`).toString(), g = k => { const m = o.match(new RegExp(`${k}: ([\\d.]+) (KB|MB|GB)`)); return m ? mb(m[1], m[2]) : -1 }; return [g('phys_footprint'), g('phys_footprint_peak')] }).sort((a, b) => b[1] - a[1])[0]
    const k = BIN.split('/').pop() + (paint ? ' painted' : ' text only'); (all[k] ??= []).push(seen)
  } catch (e) { console.log('FAIL', BIN.split('/').pop(), paint, String(e.message).split('\n')[0]) }
  try { process.kill(-p.pid, 'SIGKILL') } catch {}
}
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1]
for (const k in all) { const now = all[k].map(x => x[0]), top = all[k].map(x => x[1]); console.log(k.padEnd(26), `peak median ${med(top)} (${top.join(' ')})`, `| afterwards median ${med(now)} (${now.join(' ')})`) }
process.exit(0)
