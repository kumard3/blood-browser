import { spawn, execSync } from 'node:child_process'; import { chromium } from 'playwright-core'
const [, , HOME, base, ...bins] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)); let port = +base
for (const BIN of bins) for (const paint of [false, true]) for (let r = 0; r < 2; r++) {
  const CH = /chrome/i.test(BIN), pt = port++, p = spawn(BIN, CH ? ['--headless=new', '--no-first-run', `--remote-debugging-port=${pt}`, `--user-data-dir=/tmp/bbx-ch${pt}`] : ['serve', '--cdp', `--port=${pt}`], { env: { HOME, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true })
  const now = () => Math.round(Math.max(...execSync('ps -axo pgid=,rss=,command=').toString().trim().split('\n').filter(l => !CH || l.includes('--type=renderer')).map(l => l.trim().split(/\s+/).slice(0, 2).map(Number)).filter(x => x[0] === p.pid).map(x => x[1])) / 1024)
  try { let b; for (let j = 0; !b && j < 20; j++) { await sleep(300); b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 5000 }).catch(() => null) } const pg = await (await b.newContext()).newPage(); await pg.setContent('<p id=t>Hello 🔥</p>'); await pg.evaluate(() => t.offsetWidth); if (paint) await pg.screenshot(); await sleep(700); console.log(BIN.split('/').pop().padEnd(26), paint ? 'text + picture' : 'text only     ', now(), 'MB') } catch (e) { console.log('FAIL', String(e.message).split('\n')[0]) }
  try { process.kill(-p.pid, 'SIGKILL') } catch {}
}
process.exit(0)
