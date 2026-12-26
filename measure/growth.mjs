import http from 'node:http'
import { spawn, execSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { chromium } from 'playwright-core'
const [, , BIN, base, secs = '40'] = process.argv, chrome = /chrome/i.test(BIN), sleep = ms => new Promise(r => setTimeout(r, ms))
const kf = '@keyframes s{to{transform:translateX(-9px)}}@keyframes g{from{height:min(100%,3px)}to{height:min(100%,9px)}}'
const page = (h, name = 's') => `<!doctype html><style>${kf}.c{height:9px}.c i{display:block;height:${h};animation:1.8s linear infinite ${name}}</style><div class=c>${'<i></i>'.repeat(400)}</div><script>new IntersectionObserver(()=>{}).observe(document.querySelector('.c'))</script>`
const pages = { px: page('3px'), calc: page('calc(100% + 3px)'), min: page('min(100%,3px)'), max: page('max(1%,3px)'), clamp: page('clamp(1px,50%,3px)'), animated: page('3px', 'g') }
http.createServer((q, s) => { const p = pages[q.url.slice(1)]; s.statusCode = p ? 200 : 404; s.setHeader('content-type', 'text/html'); s.end(p ?? '') }).listen(+base + 90, '127.0.0.1')
await Promise.all(Object.keys(pages).map(async (k, i) => {
  const port = +base + i, home = mkdtempSync('/tmp/g-'), line = []; let st = 'ok'
  const p = spawn(BIN, chrome ? ['--headless=new', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${home}`] : ['serve', '--cdp', `--port=${port}`], { env: { HOME: home, TMPDIR: home, PATH: '/usr/bin:/bin' }, detached: true, stdio: 'ignore' })
  const big = () => execSync('ps -axo pid=,pgid=,rss=,time=,args=').toString().trim().split('\n').map(l => l.trim().split(/\s+/)).filter(r => +r[1] === p.pid && (!chrome || r.includes('--type=renderer'))).sort((a, b) => b[2] - a[2])[0]
  try {
    let b; for (let n = 0; !b; n++) { await sleep(3000); b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 15000 }).catch(e => { if (n > 12) throw e }) }
    const pg = await (b.contexts()[0] ?? await b.newContext()).newPage()
    await pg.goto(`http://127.0.0.1:${+base + 90}/${k}`, { timeout: 15000 }); const n = await pg.evaluate(() => document.querySelectorAll('.c i').length); if (n !== 400) throw new Error('page not loaded')
    for (let t = 0; t < +secs; t += 5) { await sleep(5000); line.push(Math.round(big()[2] / 1024)) }
    st = 'ok, cpu ' + big()[3]
  } catch (e) { st = 'FAIL ' + String(e.message).split('\n')[0] }
  try { process.kill(-p.pid, 'SIGKILL') } catch {}
  console.log(k.padEnd(9), 'MB every 5 s:', line.map(x => String(x).padStart(4)).join(' '), st)
}))
process.exit(0)
