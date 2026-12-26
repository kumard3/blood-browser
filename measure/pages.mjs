import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
const [, , BIN, base, OUT] = process.argv, isChrome = /chrome/i.test(BIN), sleep = ms => new Promise(r => setTimeout(r, ms)), N = 'https://the-internet.herokuapp.com/'
const h = await (await fetch(N)).text(), links = [...new Set([...h.matchAll(/href=['"](\/[^'"]+)['"]>/g)].map(m => m[1]))].filter(p => !/basic_auth|digest_auth|download_secure/.test(p)), out = {}
const home = mkdtempSync(join(tmpdir(), 'pg-')), port = +base, p = spawn(BIN, isChrome ? ['--headless=new', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${home}`] : ['serve', '--cdp', `--port=${port}`], { env: { HOME: home, TMPDIR: home, PATH: '/usr/bin:/bin' }, detached: true, stdio: 'ignore' })
let b; for (let i = 0; !b && i < 25; i++) { await sleep(400); b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 8000 }).catch(() => null) }
await Promise.all([0, 1, 2, 3].map(async () => { for (let l; (l = links.shift());) { const c = await b.newContext(), g = await c.newPage(), errs = []; g.on('pageerror', e => errs.push(String(e.message).slice(0, 120))); g.on('dialog', d => d.dismiss().catch(() => {}))
  try { const r = await g.goto(new URL(l, N).href, { timeout: 40000 }); await sleep(2500); out[l] = { status: r?.status(), text: (await g.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim(), els: await g.evaluate(() => document.querySelectorAll('*').length), errs } } catch (e) { out[l] = { fail: String(e.message).split('\n')[0].slice(0, 140) } } await c.close().catch(() => {}) } }))
writeFileSync(OUT, JSON.stringify(out)); console.log(Object.keys(out).length, 'pages,', Object.values(out).filter(x => x.fail).length, 'failed'); try { process.kill(-p.pid, 'SIGKILL') } catch {} process.exit(0)
