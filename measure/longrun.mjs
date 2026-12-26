import { spawn, execSync } from 'node:child_process'; import http from 'node:http'; import { chromium } from 'playwright-core'
const [, , HOME, base, minutes, ...bins] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms))
const head = '<!doctype html><meta charset=utf-8><body>', pages = {
  '/read': '<p style="font-size:24px">only read 🔥 🎉</p>', '/paint': '<p style="font-size:24px">painted 👩‍🚀 🇮🇳</p>',
  '/parts': `<script>const s=new CSSStyleSheet();s.replaceSync(Array.from({length:1500},(_,i)=>'.u'+i+'{color:rgb('+i%255+',0,0);margin:'+i%9+'px}').join(''));customElements.define('x-part',class extends HTMLElement{connectedCallback(){const r=this.attachShadow({mode:'open'});r.adoptedStyleSheets=[s];r.innerHTML='<p class=u7>part 🔥</p>'}});document.body.innerHTML='<x-part></x-part>'.repeat(200)</script>`,
  '/move': '<style>@keyframes m{to{width:clamp(20px,calc(10vw + 40px),300px);margin-left:min(20vw,90px)}}b{display:block;width:max(10px,2vw);height:20px;background:teal;animation:m .4s infinite alternate}</style>' + '<b></b>'.repeat(12) + '<p>🎉 moving</p>',
}
const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end(head + (pages[q.url] ?? 'x')) }); await new Promise(r => srv.listen(+base - 1, '127.0.0.1', r)); const S = `http://127.0.0.1:${+base - 1}`
await Promise.all(bins.map(async (BIN, i) => {
  const name = BIN.split('/').pop(), CH = /chrome/i.test(BIN), pt = +base + i, p = spawn(BIN, CH ? ['--headless=new', '--no-first-run', `--remote-debugging-port=${pt}`, `--user-data-dir=/tmp/bbx-l${pt}`] : ['serve', '--cdp', `--port=${pt}`], { env: { HOME, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true })
  const now = () => Math.round(Math.max(...execSync('ps -axo pgid=,rss=,command=').toString().trim().split('\n').filter(l => !CH || l.includes('--type=renderer')).map(l => l.trim().split(/\s+/).slice(0, 2).map(Number)).filter(x => x[0] === p.pid).map(x => x[1])) / 1024)
  const seen = [], want = 6; let rounds = 0, bad = 0, why = ''
  try {
    let b; for (let j = 0; !b && j < 30; j++) { await sleep(400); b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 5000 }).catch(() => null) }
    const pg = await (await b.newContext()).newPage(); pg.setDefaultTimeout(20000)
    const t0 = Date.now(), end = t0 + minutes * 60000
    while (Date.now() < end) {
      for (const u of ['/read', '/paint', '/parts', '/move']) try { await pg.goto(S + u); const t = await pg.evaluate(() => (document.querySelector('x-part')?.shadowRoot ?? document.body).textContent); if (!/🔥|🎉|🚀/u.test(t)) throw new Error('text missing on ' + u); if (u === '/move') await sleep(1500); if (u !== '/read') await pg.screenshot() } catch (e) { bad++; why ||= String(e.message).split('\n')[0].slice(0, 120) }
      rounds++; if (Date.now() - t0 > (seen.length + 1) * minutes * 60000 / want) seen.push(now())
    }
    seen.push(now())
  } catch (e) { why ||= String(e.message).split('\n')[0].slice(0, 120) }
  console.log(name.padEnd(14), `${rounds} rounds, ${rounds * 4} pages, ${bad} errors ${why}`, '| MB over time:', seen.join(' ')); try { process.kill(-p.pid, 'SIGKILL') } catch {}
}))
process.exit(0)
