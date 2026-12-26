import http from 'node:http'
import { spawn, execSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
const [, , BIN, base, secs = '60'] = process.argv, isChrome = /chrome/i.test(BIN), sleep = ms => new Promise(r => setTimeout(r, ms)), port = +base, L = `http://127.0.0.1:${port + 50}`
http.createServer((q, s) => { const inn = (q.headers.cookie ?? '').includes('sid='); if (q.method === 'POST') { s.writeHead(302, { location: '/feed', 'set-cookie': 'sid=x; HttpOnly; Path=/' }); return s.end() } s.setHeader('content-type', 'text/html')
  s.end('<!doctype html><style>@keyframes s{to{transform:translateX(9px)}}li{height:clamp(10px,2vw,20px);animation:1s linear infinite s}</style>' + (q.url === '/feed' && inn ? '<h1>Feed</h1><ul>' + '<li>post</li>'.repeat(300) + '</ul><script>new IntersectionObserver(()=>{}).observe(document.querySelector("ul"))</script>' : '<form method=post><input name=u><input name=p type=password><button>Log in</button></form>')) }).listen(port + 50, '127.0.0.1')
const home = mkdtempSync(join(tmpdir(), 'sk-')), p = spawn(BIN, isChrome ? ['--headless=new', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${home}`] : ['serve', '--cdp', `--port=${port}`], { env: { HOME: home, TMPDIR: home, PATH: '/usr/bin:/bin' }, detached: true, stdio: 'ignore' })
let b; for (let i = 0; !b && i < 25; i++) { await sleep(400); b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 8000 }).catch(() => null) }
const mem = () => Math.round(execSync('ps -axo pgid=,rss=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)).filter(r => r[0] === p.pid).reduce((a, r) => a + r[1], 0) / 1024)
const c0 = await b.newContext(), stay = await c0.newPage(); let n = 0, bad = 0; const line = [mem()], end = Date.now() + secs * 1000; let next = Date.now() + secs * 100
while (Date.now() < end) { try { const c = await b.newContext(), g = await c.newPage(); g.setDefaultTimeout(9000); await g.goto(L + '/'); await g.fill('[name=u]', 'kim'); await g.fill('[name=p]', 'pw'); await g.click('button'); await g.waitForURL('**/feed'); if (await g.locator('li').count() !== 300) bad++; await g.screenshot(); await c.close(); await stay.goto(L + '/'); n++ } catch (e) { bad++; console.log(String(e.message).split('\n')[0].slice(0, 140)); if (bad > 5) break } if (Date.now() > next) { line.push(mem()); next += secs * 100 } }
console.log(`${n} logins in a row in one browser, ${bad} failed, all processes together MB: ${line.join(' ')}`); try { process.kill(-p.pid, 'SIGKILL') } catch {} process.exit(0)
