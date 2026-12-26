import { spawn, execSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { writeFileSync } from 'node:fs'; import { chromium } from 'playwright-core'
const [, , HOME, base, ...bins] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)), sha = b => createHash('sha1').update(b).digest('hex').slice(0, 10)
const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60'><text x='5' y='45' font-size='40'>🔥🎉</text></svg>`
const T = {
  text: ['<p style="font-size:14px">a 🔥 b 🎉</p><p style="font-size:33px;font-style:italic">👩‍🚀 🇮🇳</p><p style="font-size:90px">🦊</p>', p => p.screenshot()],
  isolate: ['<p style="font-size:30px">in \u2068r/nasa\u2069 x</p><input placeholder="in \u2068r/nasa\u2069">', p => p.screenshot()],
  canvas: ['<canvas id=c width=200 height=80></canvas>', p => p.evaluate(() => { const x = c.getContext('2d'); x.font = '50px sans-serif'; x.fillText('🔥🎉', 5, 60); return c.toDataURL() })],
  measure: ['', p => p.evaluate(() => { const x = document.createElement('canvas').getContext('2d'); x.font = '50px sans-serif'; const m = x.measureText('🔥a🎉'); return [m.width, m.actualBoundingBoxAscent, m.actualBoundingBoxRight].join() })],
  svgcanvas: ['<p id=t>🔥</p><canvas id=c width=200 height=80></canvas>', p => p.evaluate(async s => { t.offsetWidth; const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); await i.decode(); c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL() }, svg)],
  svgblob: ['<p id=t>🔥</p><canvas id=c width=200 height=80></canvas>', p => p.evaluate(async s => { t.offsetWidth; const b = await createImageBitmap(new Blob([s], { type: 'image/svg+xml' })).catch(e => String(e)); if (typeof b === 'string') return b; c.getContext('2d').drawImage(b, 0, 0); return c.toDataURL() }, svg)],
  svgpage: [`<img src="data:image/svg+xml,${encodeURIComponent(svg)}">`, p => p.screenshot()],
  pdf: ['<p style="font-size:33px">a 🔥 b 🎉</p>', async p => { const b = await p.pdf(); if (!/\/Subtype ?\/Image/.test(b.toString('latin1'))) throw new Error('no picture in the PDF, fonts ' + (b.toString('latin1').match(/\/BaseFont ?\/[^ ]+/g) ?? []).join()); return Buffer.from(b.toString('latin1').replace(/\/(CreationDate|ModDate) ?\([^)]*\)/g, '').replace(/\/ID ?\[[^\]]*\]/g, ''), 'latin1') }],
}
const res = {}; let port = +base
await Promise.all(bins.map(async (BIN, i) => { for (const [k, [html, f]] of Object.entries(T)) {
  const pt = port++, p = spawn(BIN, ['serve', '--cdp', `--port=${pt}`], { env: { HOME, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true }); let top = 0, out
  const w = setInterval(() => { try { top = Math.max(top, ...execSync('ps -axo pgid=,rss=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)).filter(r => r[0] === p.pid).map(r => r[1] / 1024)) } catch {} }, 80)
  try { let b; for (let j = 0; !b && j < 20; j++) { await sleep(300); b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 5000 }).catch(() => null) } const pg = await (await b.newContext({ viewport: { width: 400, height: 300 } })).newPage(); await pg.setContent('<!doctype html>' + html); await sleep(300); const lay = Math.round(top); out = await f(pg); if (Buffer.isBuffer(out)) writeFileSync(`emo-${k}-${i}.${k === 'pdf' ? 'pdf' : 'png'}`, out); else if (out.startsWith('data:')) writeFileSync(`emo-${k}-${i}.png`, Buffer.from(out.split(',')[1], 'base64')); out = `${sha(out)} ${String(out.length).padStart(6)} before painting ${lay} MB, highest ${Math.round(top)} MB` } catch (e) { out = 'FAIL ' + String(e.message).split('\n')[0].slice(0, 90) }
  clearInterval(w); try { process.kill(-p.pid, 'SIGKILL') } catch {}; (res[k] ??= [])[i] = out
} }))
for (const [k, v] of Object.entries(res)) { console.log(k.padEnd(10), v[0].slice(0, 10) === v[1].slice(0, 10) ? 'SAME' : 'DIFFERENT'); v.forEach((x, i) => console.log('   ', bins[i].split('/').pop().padEnd(9), x)) }
process.exit(0)
