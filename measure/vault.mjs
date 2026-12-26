import http from 'node:http'
import { spawn } from 'node:child_process'
const [, , BIN, HOME_DIR] = process.argv, PW = 'demo-pass-7731', say = (ok, t) => console.log(ok ? 'PASS' : 'FAIL', t)
const site = port => http.createServer((q, s) => {
  const ck = q.headers.cookie ?? '', u = q.url.split('?')[0]; s.setHeader('content-type', 'text/html')
  if (u === '/login' && q.method === 'POST') { let b = ''; q.on('data', d => b += d); return q.on('end', () => { const f = new URLSearchParams(b); if (f.get('user') !== 'demo' || f.get('pass') !== PW) { s.statusCode = 401; return s.end('<h1>wrong</h1>') } s.writeHead(302, { location: '/feed', 'set-cookie': 'auth=cookie-secret-991; Path=/; HttpOnly' }); s.end() }) }
  if (u === '/feed') return s.end(ck.includes('cookie-secret-991') ? '<h1>Your feed</h1><p>private post</p>' : '<h1>Please log in</h1>')
  s.end('<form method=post action=/login><input name=user><input name=pass type=password><button>Log in</button></form>')
}).listen(port, '127.0.0.1')
site(18990); site(18991); const A = 'http://127.0.0.1:18990', B = 'http://127.0.0.1:18991'
const p = spawn(BIN, ['mcp', '--allow-private-networks', '--secret', `DEMO_PW=${A}`], { env: { HOME: HOME_DIR, TMPDIR: HOME_DIR, PATH: '/usr/bin:/bin', DEMO_PW: PW } }); let buf = '', all = '', id = 0; const wait = {}
p.stderr.on('data', d => all += d); p.stdout.on('data', d => { all += d; buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); wait[m.id]?.(m) } catch {} } })
const rpc = (method, params) => new Promise((ok, no) => { const n = ++id; wait[n] = ok; setTimeout(() => no(new Error('no answer: ' + method)), 9000); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n') })
const call = async (name, args = {}) => { const m = await rpc('tools/call', { name, arguments: args }); return { bad: !!(m.error || m.result?.isError), text: JSON.stringify(m.error ?? m.result?.content ?? m).slice(0, 1500) } }
try {
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } }); p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
  const tools = (await rpc('tools/list', {})).result.tools; console.log('tools:', tools.map(t => t.name).join(' ')); let r
  r = await call('goto', { url: B }); r = await call('fill', { selector: '[name=pass]', secret: 'DEMO_PW' }); say(r.bad, 'password is refused on another site: ' + r.text.slice(0, 160))
  await call('goto', { url: A }); r = await call('fill', { selector: '[name=pass]', value: 'typed-in-the-open' }); say(r.bad, 'a password written in the open is refused: ' + r.text.slice(0, 160))
  await call('fill', { selector: '[name=user]', value: 'demo' }); r = await call('fill', { selector: '[name=pass]', secret: 'DEMO_PW' }); say(!r.bad, 'password by name is accepted: ' + r.text.slice(0, 120))
  r = await call('html'); say(!r.text.includes(PW), 'page source does not show it'); r = await call('evaluate', { expression: 'document.querySelector("[name=pass]").value' }); say(r.bad && !r.text.includes(PW), 'JavaScript cannot read it: ' + r.text.slice(0, 140)); r = await call('screenshot'); say(r.bad, 'screenshot is refused: ' + r.text.slice(0, 120))
  r = await call('click', { selector: 'button' }); await new Promise(r => setTimeout(r, 800)); r = await call('goto', { url: A + '/feed' }); r = await call('markdown'); say(/private post/.test(r.text), 'logged in and reads the private page: ' + r.text.slice(0, 120))
  for (const n of tools.map(t => t.name).filter(n => /cookie/i.test(n))) { r = await call(n); say(!r.text.includes('cookie-secret-991'), `${n} hides the cookie value: ` + r.text.slice(0, 200)) }
  say(!all.includes(PW), 'the password appears nowhere in all output'); say(!all.includes('cookie-secret-991'), 'the login cookie appears nowhere in all output')
} catch (e) { say(false, e.message) }
p.kill('SIGKILL'); process.exit(0)
