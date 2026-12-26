import { spawn } from 'node:child_process'; import { createHash } from 'node:crypto'; import { mkdirSync, writeFileSync } from 'node:fs'; import http from 'node:http'; import { chromium } from 'playwright-core'
const [, , HOME, base, A, B, only = ''] = process.argv, bins = [A, B], sleep = ms => new Promise(r => setTimeout(r, ms)), sha = x => createHash('sha1').update(x).digest('hex').slice(0, 10)
const E = '🔥🎉👩‍🚀🇮🇳👍🏽❤️', svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="50"><text x="4" y="38" font-size="32">🎉</text></svg>`, uri = `data:image/svg+xml,${encodeURIComponent(svg)}`
const site = http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(`<!doctype html><title>${q.url}</title><p style="font-size:30px">${q.url === '/plain' ? 'plain' : 'page ' + q.url + ' 🔥🎉'}</p>`) }); await new Promise(r => site.listen(+base - 1, '127.0.0.1', r)); const S = `http://127.0.0.1:${+base - 1}`
const shot = (p, o = {}) => p.screenshot({ animations: 'disabled', ...o }), rects = p => p.evaluate(() => JSON.stringify([...document.querySelectorAll('body *')].map(e => { const r = e.getBoundingClientRect(); return [e.tagName, r.x, r.y, r.width, r.height] })))
const pdf = async p => Buffer.from((await p.pdf()).toString('latin1').replace(/\/(CreationDate|ModDate) ?\([^)]*\)/g, '').replace(/\/ID ?\[[^\]]*\]/g, ''), 'latin1')
const big = (h, px = 30) => `<div style="font-size:${px}px">${h}</div>`, every = []; for (let c = 0x1f300; c < 0x1faff; c++) { const s = String.fromCodePoint(c); if (/\p{Emoji_Presentation}/u.test(s)) every.push(s) }
const T = {
  'text first, then picture': [big(`a ${E} b`), async p => [await rects(p), await shot(p), await rects(p)]],
  'emoji added later': [big('<span id=t>none</span>'), async p => { const a = await shot(p); await p.evaluate(() => { t.textContent = '🔥 later' }); const r = await rects(p); return [a, r, await shot(p), await shot(p)] }],
  'typed into fields': [big('<input id=i style="font-size:24px"><textarea id=a style="font-size:24px;overflow:hidden;width:300px;height:80px"></textarea><div id=d contenteditable>x</div>'), async p => { await p.fill('#i', `in ${E}`); await p.fill('#a', `area ${E}`); await p.click('#d'); await p.keyboard.insertText('🎉'); await p.evaluate(() => document.activeElement.blur()); return [await p.inputValue('#i'), await p.innerText('#d'), await shot(p)] }],
  'before and marker': [`<style>p::before{content:"🔥 "}li::marker{content:"🎉 "}</style>${big('<p>one</p><ul><li>two</li></ul>')}`, async p => [await rects(p), await shot(p)]],
  'buttons and lists': [big('<button style="font-size:24px">🔥 Go</button><select style="font-size:24px"><option>🎉 One</option></select><input placeholder="🚀 find">'), async p => [await rects(p), await shot(p)]],
  'every emoji': [big(every.join(' '), 18), async p => [await rects(p), await shot(p, { fullPage: true })]],
  'families, skin, flags, keys': [big('👨‍👩‍👧‍👦 👍🏿 👩🏽‍💻 🇮🇳 🇺🇸 🏴󠁧󠁢󠁳󠁣󠁴󠁿 1️⃣ #️⃣ 🧑🏻‍❤️‍🧑🏾'), async p => [await rects(p), await shot(p)]],
  'sizes': [[6, 8, 12, 20, 40, 96, 160, 300].map(n => `<span style="font-size:${n}px">🔥</span>`).join(' '), async p => [await rects(p), await shot(p, { fullPage: true })]],
  'effects': [big('<p style="opacity:.4">🔥</p><p style="transform:rotate(30deg);width:60px">🎉</p><p style="filter:blur(2px)">🚀</p><p style="text-shadow:3px 3px 2px red;text-decoration:underline">🔥 x</p>'), async p => [await shot(p)]],
  'text and picture style': [big('❤︎ ❤️ ☎︎ ☎️ ©︎ ©️ ♻︎ ♻️'), async p => [await rects(p), await shot(p)]],
  'font named directly': [`<div style='font:30px "Apple Color Emoji"'>123 abc 🔥</div>`, async p => [await rects(p), await shot(p)]],
  'shadow root': ['<x-e></x-e><script>customElements.define("x-e",class extends HTMLElement{connectedCallback(){this.attachShadow({mode:"open"}).innerHTML="<p style=font-size:30px>🔥 in</p>"}})</script>', async p => [await shot(p)]],
  'iframe': [`<iframe width=300 height=120 srcdoc="<p style='font-size:30px'>🎉 frame</p>"></iframe>`, async p => { await sleep(300); return [await p.frames()[1].innerText('p'), await shot(p)] }],
  'svg in the page': [svg + `<img src="${uri}">`, async p => [await shot(p)]],
  'svg as background': [`<div style='width:200px;height:120px;background:url("${uri}")'></div><div style='width:80px;height:50px;background:teal;mask:url("${uri}")'></div>`, async p => [await shot(p)]],
  'canvas, twice': ['<canvas id=c width=300 height=100></canvas>', p => p.evaluate(() => { const x = c.getContext('2d'); x.font = '40px sans-serif'; const m = x.measureText('🔥🎉').width; x.fillText('🔥🎉', 5, 50); const a = c.toDataURL(); x.fillText('👍🏽', 120, 60); x.strokeText('🚀', 200, 60); return [String(m), a, c.toDataURL()] })],
  'offscreen canvas': ['', p => p.evaluate(async () => { const o = new OffscreenCanvas(120, 60), x = o.getContext('2d'); x.font = '40px sans-serif'; x.fillText('🔥', 5, 50); return [[...x.getImageData(0, 0, 120, 60).data].join()] })],
  'next page and back': ['', async p => { await p.goto(S + '/a'); const a = await shot(p); await p.goto(S + '/plain'); await p.goto(S + '/b'); const t = await p.innerText('p'); const b = await shot(p); for (let n = 0; n < 2; n++) { await p.evaluate(() => { history.back() }); await sleep(700) } return [a, t, b, await p.title(), await shot(p)] }],
  'reload': ['', async p => { await p.goto(S + '/r'); const a = await shot(p); await p.reload(); return [a, await shot(p)] }],
  'double resolution': [big(`2x ${E}`), async p => [await rects(p), await shot(p)], { deviceScaleFactor: 2 }],
  'one element only': [big('<b id=t>🔥 one</b> 🎉 two'), async p => [await p.locator('#t').screenshot()]],
  'pdf first': [big(`p ${E}`), async p => [await pdf(p), await shot(p), await pdf(p)]],
  'long page, scrolled': [Array.from({ length: 300 }, (_, i) => `<p>${i} ${every[i]}</p>`).join(''), async p => { const a = await shot(p); await p.evaluate(() => scrollTo(0, 5000)); return [a, await shot(p), await shot(p, { fullPage: true })] }],
  'two tabs': [big('🔥 first'), async (p, ctx) => { const r = await rects(p), q = await ctx.newPage(); await q.setContent('<!doctype html><p style="font-size:30px">🎉 second</p>'); return [r, await shot(q), await shot(p)] }],
  'wrapped lines': [`<div style="width:120px;font-size:22px">${every.slice(0, 60).join('')}</div>`, async p => [await rects(p), await shot(p)]],
  'changing emoji': [big('<span id=t></span>'), async p => { await p.evaluate(async L => { for (const c of L) { t.textContent = c + ' tick'; t.offsetWidth; await new Promise(r => requestAnimationFrame(r)) } }, every.slice(0, 40)); return [await rects(p), await shot(p)] }],
  'text for an agent': [big(`Read <a href=#>this 🔥</a> ${E}`), async p => [await p.innerText('body'), await p.locator('body').ariaSnapshot()]],
}
mkdirSync('wide', { recursive: true }); const res = {}
await Promise.all(bins.map(async (BIN, i) => {
  const CH = /chrome/i.test(BIN), pt = +base + i, p = spawn(BIN, CH ? ['--headless=new', '--no-first-run', `--remote-debugging-port=${pt}`, `--user-data-dir=/tmp/bbx-w${pt}`] : ['serve', '--cdp', `--port=${pt}`], { env: { HOME, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true })
  let b; for (let j = 0; !b && j < 30; j++) { await sleep(400); b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 5000 }).catch(() => null) }
  for (const [k, [html, f, o]] of Object.entries(T).filter(x => x[0].includes(only))) { let out; try { const ctx = await b.newContext({ viewport: { width: 500, height: 400 }, ...o }), pg = await ctx.newPage(); pg.setDefaultTimeout(20000); await pg.setContent('<!doctype html><meta charset=utf-8><body>' + html); out = await f(pg, ctx); await ctx.close() } catch (e) { out = ['FAIL ' + String(e.message).split('\n')[0].slice(0, 120)] }
    out.forEach((x, n) => Buffer.isBuffer(x) && writeFileSync(`wide/${k.replace(/\W+/g, '-')}-${n}-${i}.${x.slice(0, 4) == '%PDF' ? 'pdf' : 'png'}`, x)); (res[k] ??= [])[i] = out.map(x => String(x).startsWith('FAIL') ? x : sha(x)) }
  try { process.kill(-p.pid, 'SIGKILL') } catch {}
}))
let same = 0; for (const [k, [a, b]] of Object.entries(res)) { const bad = [...a, ...b].filter(x => x.startsWith('FAIL')), ok = !bad.length && a.join() === b.join(); same += ok; console.log(ok ? 'same     ' : bad.length ? 'FAIL     ' : 'DIFFERENT', k, ok ? `(${a.length})` : `| ${a.join(' ')} | ${b.join(' ')}`) }
console.log(`${same} of ${Object.keys(res).length} the same`); process.exit(0)
