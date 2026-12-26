import { spawn, execSync } from 'node:child_process'
import { chromium } from 'playwright-core'
const [, , BIN, HOME_DIR, base = '9800'] = process.argv, sleep = ms => new Promise(r => setTimeout(r, ms)); let port = +base
const cases = { 'plain English': 'Hello world', 'one emoji': 'Hello 🔥', 'Chinese': 'Hello 你好', 'Arabic + Hindi': 'Hello مرحبا नमस्ते', 'Japanese + Korean': 'こんにちは 안녕', 'all of them': 'Hello 🔥 你好 مرحبا नमस्ते こんにちは 안녕 ไทย' }
for (const [n, t] of Object.entries(cases)) {
  const pt = ++port, p = spawn(BIN, ['serve', '--cdp', `--port=${pt}`], { env: { HOME: HOME_DIR, TMPDIR: HOME_DIR, PATH: '/usr/bin:/bin' }, stdio: 'ignore', detached: true }); let peak = 0
  const tree = () => { const a = execSync('ps -axo pid=,ppid=,rss=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)), s = new Set([p.pid]); for (let i = 0; i < 4; i++) for (const [q, pp] of a) if (s.has(pp)) s.add(q); return a.filter(r => s.has(r[0])) }
  const w = setInterval(() => { try { peak = Math.max(peak, ...tree().map(r => r[2] / 1024)) } catch {} }, 100); await sleep(1000); let out
  try { const b = await chromium.connectOverCDP(`http://127.0.0.1:${pt}`, { timeout: 8000 }), pg = await (b.contexts()[0] ?? await b.newContext()).newPage(); pg.setDefaultTimeout(6000); await pg.setContent(`<p>${t}</p><input>`); await Promise.race([pg.screenshot(), sleep(8000)]); await pg.fill('input', 'x'); await sleep(300); out = 'ok' } catch (e) { out = 'FAIL ' + String(e.message).split('\n')[0].slice(0, 90) }
  clearInterval(w); for (const [q] of tree()) try { process.kill(q, 'SIGKILL') } catch {}; console.log(n.padEnd(18), `${Math.round(peak)} MB`.padStart(8), out)
}
process.exit(0)
