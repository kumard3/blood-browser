import http from 'node:http'
import { spawn, execSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
const [, , BIN, base, ...only] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)), isChrome = /chrome/i.test(BIN)
const page = (roots, rules) => `<!doctype html><body><script>
const s = new CSSStyleSheet(); s.replaceSync(Array.from({ length: ${rules} }, (_, i) => '.u' + i + '{color:rgb(' + i % 255 + ',0,0);margin:' + i % 9 + 'px}').join(''))
customElements.define('x-part', class extends HTMLElement { connectedCallback() { const r = this.attachShadow({ mode: 'open' }); r.adoptedStyleSheets = [s]; r.innerHTML = '<p class=u7>text</p>' } })
document.body.innerHTML = '<x-part></x-part>'.repeat(${roots}); document.title = getComputedStyle(document.querySelector('x-part:last-child').shadowRoot.firstChild).color</script>`
const P = { 'r1': [1, 3000], 'r50': [50, 3000], 'r100': [100, 3000], 'r300': [300, 3000], 'r1000': [1000, 3000] }
const srv = http.createServer((q, s) => { const p = P[q.url.slice(1)]; s.setHeader('content-type', 'text/html'); s.end(p ? page(...p) : '') }).listen(+base + 90, '127.0.0.1')
for (const [i, k] of Object.keys(P).filter(k => !only.length || only.includes(k)).entries()) {
  const port = +base + i, home = mkdtempSync(join(tmpdir(), 'ad-')), p = spawn(BIN, isChrome ? ['--headless=new', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${home}`] : ['serve', '--cdp', `--port=${port}`], { env: { HOME: home, TMPDIR: home, PATH: '/usr/bin:/bin' }, detached: true, stdio: 'ignore' })
  let st, top = 0; const big = () => Math.round(Math.max(...execSync('ps -axo pgid=,rss=,command=').toString().trim().split('\n').filter(l => !isChrome || l.includes('--type=renderer')).map(l => l.trim().split(/\s+/).slice(0, 2).map(Number)).filter(r => r[0] === p.pid).map(r => r[1])) / 1024), w = setInterval(() => { try { top = Math.max(top, big()) } catch {} }, 100)
  try { let b; for (let j = 0; !b && j < 25; j++) { await sleep(400); b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 8000 }).catch(() => null) } const pg = await (await b.newContext()).newPage(); const t0 = Date.now(); await pg.goto(`http://127.0.0.1:${+base + 90}/${k}`, { timeout: 40000 }); const c = await pg.title(), ms = Date.now() - t0; await sleep(800); const n = await pg.evaluate(() => document.querySelectorAll('x-part').length); st = `${c === 'rgb(7, 0, 0)' ? 'ok' : 'WRONG ' + c}, ${n} parts, ${ms} ms, now ${big()} MB` } catch (e) { st = 'FAIL ' + String(e.message).split('\n')[0].slice(0, 100) }
  clearInterval(w); try { process.kill(-p.pid, 'SIGKILL') } catch {}; console.log(k.padEnd(6), st, '| highest', top, 'MB')
}
process.exit(0)
