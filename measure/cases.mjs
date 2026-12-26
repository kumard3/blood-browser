import http from 'node:http'
import { spawn } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [, , BIN, base, rounds = '1', only] = process.argv
const isChrome = /chrome/i.test(BIN), sleep = ms => new Promise(r => setTimeout(r, ms))
const NET = 'https://the-internet.herokuapp.com', SHOP = 'https://www.saucedemo.com', QUOTES = 'https://quotes.toscrape.com', TODO = 'https://demo.playwright.dev/todomvc', PRACTICE = 'https://practicetestautomation.com/practice-test-login/', TOTP = 'https://authenticationtest.com/totpChallenge/'
const must = (ok, why) => { if (!ok) throw new Error(why) }
const eq = (a, b, why) => must(JSON.stringify(a) === JSON.stringify(b), `${why}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`)
let port = +base
const LOCAL = `http://127.0.0.1:${+base + 900}`

const jar = q => Object.fromEntries((q.headers.cookie ?? '').split(/;\s*/).filter(Boolean).map(c => c.split('=')))
const read = q => new Promise(r => { let b = ''; q.on('data', d => b += d); q.on('end', () => r(b)) })
http.createServer(async (q, s) => {
  const u = new URL(q.url, LOCAL), html = (b, h = {}) => { s.writeHead(200, { 'content-type': 'text/html', ...h }); s.end('<!doctype html>' + b) }
  if (u.pathname === '/app') return html(`<button id=go>Sign in with Provider</button><p id=who>signed out</p><script>addEventListener('message',e=>{if(e.origin===location.origin&&e.data.user)who.textContent='signed in as '+e.data.user});go.onclick=()=>open('/provider','p','width=400,height=500')</script>`)
  if (u.pathname === '/provider') return html(`<form action=/provider/ok method=post><input name=user id=user><input name=pw type=password id=pw><button>Allow</button></form>`)
  if (u.pathname === '/provider/ok') { const f = new URLSearchParams(await read(q)); return html(f.get('pw') === 'right' ? `<script>opener.postMessage({user:${JSON.stringify(f.get('user'))}},location.origin);close()</script>` : 'wrong') }
  if (u.pathname === '/spa') return html(`<div id=root></div><script>const r=document.getElementById('root'),t=()=>localStorage.getItem('token');async function draw(){if(!t()){r.innerHTML='<input id=user><input id=pw type=password><button id=in>Log in</button><p id=err></p>';document.getElementById('in').onclick=async()=>{const a=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({user:user.value,pw:pw.value})});if(a.ok){localStorage.setItem('token',(await a.json()).token);draw()}else err.textContent='wrong password'};return}
    const a=await fetch('/api/me',{headers:{authorization:'Bearer '+t()}});r.innerHTML=a.ok?'<h1>Hello '+(await a.json()).user+'</h1><button id=out>Log out</button>':'expired';document.getElementById('out').onclick=()=>{localStorage.clear();draw()}}draw()</script>`)
  if (u.pathname === '/api/login') { const f = JSON.parse(await read(q)); s.writeHead(f.pw === 'right' ? 200 : 401, { 'content-type': 'application/json' }); return s.end(JSON.stringify(f.pw === 'right' ? { token: 't-' + f.user } : {})) }
  if (u.pathname === '/api/me') { const t = (q.headers.authorization ?? '').replace('Bearer t-', ''); s.writeHead(t ? 200 : 401, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ user: t })) }
  if (u.pathname === '/framed') return html(`<h1>Shop</h1><iframe id=f src=/framelogin width=400 height=200></iframe>`)
  if (u.pathname === '/framelogin') { if (q.method === 'POST') { const f = new URLSearchParams(await read(q)); return f.get('pw') === 'right' ? html('<p id=ok>welcome</p>', { 'set-cookie': 'sid=abc; HttpOnly; SameSite=Lax; Path=/' }) : html('wrong') } return html(`<form method=post><input name=pw type=password id=pw><button>Log in</button></form>`) }
  if (u.pathname === '/private') return html(jar(q).sid === 'abc' ? '<p id=ok>private page</p>' : '<p id=no>please log in</p>')
  if (u.pathname === '/remember') return html('<p>saved</p>', { 'set-cookie': ['sid=abc; HttpOnly; Max-Age=3600; Path=/', 'gone=1; Max-Age=0; Path=/'] })
  if (u.pathname === '/short') return html('<p>two seconds</p>', { 'set-cookie': 'sid=abc; HttpOnly; Max-Age=2; Path=/' })
  s.writeHead(404); s.end('none')
}).listen(+base + 900, '127.0.0.1')

async function browser() {
  const p = ++port, home = mkdtempSync(join(tmpdir(), 'bc-'))
  const c = spawn(BIN, isChrome ? ['--headless=new', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${p}`, `--user-data-dir=${home}`] : ['serve', '--cdp', `--port=${p}`], { env: { HOME: home, TMPDIR: home, PATH: '/usr/bin:/bin' }, detached: true, stdio: 'ignore' })
  let b, last; for (let i = 0; !b && i < 25; i++) { await sleep(400); b = await chromium.connectOverCDP(`http://127.0.0.1:${p}`, { timeout: 8000 }).catch(e => { last = e }) }
  if (!b) throw last
  return { b, stop: () => { try { process.kill(-c.pid, 'SIGKILL') } catch {} } }
}
const shopLogin = async (p, user = 'standard_user', pw = 'secret_sauce') => { await p.goto(SHOP); await p.fill('#user-name', user); await p.fill('#password', pw); await p.click('#login-button') }
const netLogin = async p => { await p.goto(NET + '/login'); await p.fill('#username', 'tomsmith'); await p.fill('#password', 'SuperSecretPassword!'); await p.click('button[type=submit]'); await p.waitForURL('**/secure') }
const code = secret => {
  const bits = [...secret].map(c => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join(''), key = Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2)))
  const t = Buffer.alloc(8); t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = createHmac('sha1', key).update(t).digest(), o = h[19] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0')
}

const cases = {
  'auto: to-do app (add, tick, filter, edit, delete, reload)': async ({ p }) => {
    await p.goto(TODO); const box = p.getByPlaceholder('What needs to be done?')
    for (const t of ['milk', 'bread', 'eggs']) { await box.fill(t); await box.press('Enter') }
    const item = p.getByTestId('todo-item'); eq(await item.count(), 3, 'items')
    await item.nth(1).getByRole('checkbox').check(); await p.getByRole('link', { name: 'Active' }).click(); eq(await item.allInnerTexts().then(x => x.map(t => t.trim())), ['milk', 'eggs'], 'filter')
    await p.getByRole('link', { name: 'All' }).click(); await item.nth(0).dblclick(); const e = item.nth(0).getByRole('textbox', { name: 'Edit' }); await e.fill('oat milk'); await e.press('Enter')
    await item.nth(2).hover(); await item.nth(2).getByRole('button', { name: 'Delete' }).click(); await p.reload(); await item.first().waitFor(); eq(await item.allInnerTexts().then(x => x.map(t => t.trim())), ['oat milk', 'bread'], 'after reload')
  },
  'auto: shop order from cart to thank you': async ({ p }) => {
    await shopLogin(p); await p.locator('.product_sort_container').selectOption('lohi'); eq(await p.locator('.inventory_item_name').first().innerText(), 'Sauce Labs Onesie', 'cheapest first')
    for (const i of [0, 1]) await p.locator('.inventory_item button').nth(i).click(); await p.click('.shopping_cart_link'); eq(await p.locator('.cart_item').count(), 2, 'cart')
    await p.click('#checkout'); await p.fill('#first-name', 'Test'); await p.fill('#last-name', 'Person'); await p.fill('#postal-code', '12345'); await p.click('#continue')
    const sum = (await p.locator('.inventory_item_price').allInnerTexts()).reduce((a, t) => a + +t.replace('$', ''), 0); must((await p.locator('.summary_subtotal_label').innerText()).includes(sum.toFixed(2)), 'wrong total')
    await p.click('#finish'); must(/thank you/i.test(await p.locator('.complete-header').innerText()), 'no thank you page')
  },
  'auto: drop-down and checkboxes': async ({ p }) => { await p.goto(NET + '/dropdown'); await p.selectOption('#dropdown', '2'); eq(await p.inputValue('#dropdown'), '2', 'option'); await p.goto(NET + '/checkboxes'); const c = p.locator('#checkboxes input'); await c.nth(0).check(); await c.nth(1).uncheck(); eq([await c.nth(0).isChecked(), await c.nth(1).isChecked()], [true, false], 'boxes') },
  'auto: wait for something that loads late': async ({ p }) => { await p.goto(NET + '/dynamic_loading/2'); await p.click('#start button'); await p.locator('#finish').waitFor({ timeout: 15000 }); eq((await p.locator('#finish').innerText()).trim(), 'Hello World!', 'text') },
  'auto: field that gets switched on later': async ({ p }) => { await p.goto(NET + '/dynamic_controls'); await p.click('#input-example button'); await p.fill('#input-example input', 'now it works', { timeout: 15000 }); eq(await p.inputValue('#input-example input'), 'now it works', 'field') },
  'auto: pages inside a page (frames)': async ({ p }) => { await p.goto(NET + '/nested_frames'); eq((await p.frameLocator('[name=frame-top]').frameLocator('[name=frame-middle]').locator('body').innerText()).trim(), 'MIDDLE', 'frame') },
  'auto: link that opens a new tab': async ({ p, c }) => { await p.goto(NET + '/windows'); const [n] = await Promise.all([c.waitForEvent('page'), p.click('.example a')]); await n.waitForLoadState(); eq((await n.locator('h3').innerText()).trim(), 'New Window', 'new tab') },
  'auto: pop-up questions (OK, cancel, type)': async ({ p }) => {
    await p.goto(NET + '/javascript_alerts'); const b = p.locator('.example button'), r = () => p.locator('#result').innerText()
    p.once('dialog', d => d.accept()); await b.nth(0).click(); must(/successfully clicked/.test(await r()), 'alert'); p.once('dialog', d => d.dismiss()); await b.nth(1).click(); must(/Cancel/.test(await r()), 'confirm'); p.once('dialog', d => d.accept('hello')); await b.nth(2).click(); must(/hello/.test(await r()), 'prompt')
  },
  'auto: upload a file': async ({ p }) => { await p.goto(NET + '/upload'); await p.setInputFiles('#file-upload', { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await p.click('#file-submit'); await p.locator('#uploaded-files').waitFor(); eq((await p.locator('#uploaded-files').innerText()).trim(), 'note.txt', 'uploaded') },
  'auto: download a file': async ({ p }) => { await p.goto(NET + '/download'); const a = p.locator('.example a[href$=".txt"]').first(), want = (await a.innerText()).trim(); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), a.click()]); eq(d.suggestedFilename(), want, 'name'); must((await d.path()) !== null, 'no file') },
  'auto: drag one box onto another': async ({ p }) => { await p.goto(NET + '/drag_and_drop'); await p.dragAndDrop('#column-a', '#column-b'); eq((await p.locator('#column-a').innerText()).trim(), 'B', 'left box') },
  'auto: text that shows on hover': async ({ p }) => { await p.goto(NET + '/hovers'); await p.locator('.figure').nth(1).hover(); must(await p.locator('.figure').nth(1).locator('h5').isVisible(), 'not visible') },
  'auto: page that loads more on scroll': async ({ p }) => { await p.goto(QUOTES + '/scroll'); await p.locator('.quote').first().waitFor(); for (let i = 0; i < 25 && await p.locator('.quote').count() < 40; i++) { await p.mouse.wheel(0, 4000); await sleep(400) } const n = await p.locator('.quote').count(); must(n >= 40, `only ${n} quotes`) },
  'auto: keyboard keys and slider': async ({ p }) => { await p.goto(NET + '/key_presses'); await p.locator('#target').press('Escape'); must(/ESCAPE/.test(await p.locator('#result').innerText()), 'key'); await p.goto(NET + '/horizontal_slider'); await p.locator('input[type=range]').focus(); for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight'); eq(await p.locator('#range').innerText(), '3', 'slider') },
  'auto: shadow DOM and right click': async ({ p }) => { await p.goto(NET + '/shadowdom'); must(/different text/.test(await p.locator('my-paragraph').first().innerText()), 'shadow text'); await p.goto(NET + '/context_menu'); let said = ''; p.once('dialog', d => { said = d.message(); d.accept() }); await p.click('#hot-spot', { button: 'right' }); must(/context menu/i.test(said), 'no menu') },
  'auto: sort a table': async ({ p }) => { await p.goto(NET + '/tables'); await p.locator('#table1 th').nth(0).click(); const n = (await p.locator('#table1 tbody tr td:first-child').allInnerTexts()); eq(n, [...n].sort(), 'order') },
  'auto: read 5 pages of a site built by scripts': async ({ p }) => { await p.goto(QUOTES + '/js/'); let n = 0; for (let i = 0; i < 5; i++) { await p.locator('.quote').first().waitFor(); n += await p.locator('.quote .text').count(); if (i < 4) { await p.locator('.next a').click(); await p.waitForURL('**/page/' + (i + 2) + '/') } } eq(n, 50, 'quotes') },
  'auto: change what the page gets from the network': async ({ p }) => { await p.route('**/api/me', r => r.fulfill({ json: { user: 'mock' } })); await p.goto(LOCAL + '/spa'); await p.evaluate(() => localStorage.setItem('token', 't-x')); await p.reload(); eq(await p.locator('h1').innerText(), 'Hello mock', 'mocked') },
  'auto: phone size and full-page picture': async ({ b }) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }), p = await c.newPage(); await p.goto(QUOTES); eq(await p.evaluate(() => innerWidth), 390, 'width'); const png = await p.screenshot({ fullPage: true }); eq([png.readUInt32BE(16), png.readUInt32BE(20) > 1700], [780, true], 'picture size'); await c.close() },

  'login: right password': async ({ p }) => { await netLogin(p); must(/logged into a secure area/i.test(await p.locator('#flash').innerText()), 'not in') },
  'login: wrong password is refused': async ({ p }) => { await p.goto(NET + '/login'); await p.fill('#username', 'tomsmith'); await p.fill('#password', 'nope'); await p.click('button[type=submit]'); must(/password is invalid/i.test(await p.locator('#flash').innerText()), 'no error shown'); await p.goto(NET + '/secure'); must(p.url().endsWith('/login'), 'got in') },
  'login: locked account shows its message': async ({ p }) => { await shopLogin(p, 'locked_out_user'); must(/locked out/i.test(await p.locator('[data-test=error]').innerText()), 'no message') },
  'login: password typed key by key': async ({ p }) => { await p.goto(PRACTICE); await p.locator('#username').pressSequentially('student', { delay: 20 }); await p.locator('#password').pressSequentially('Password123', { delay: 20 }); await p.locator('#password').press('Tab'); await p.click('#submit'); await p.waitForURL('**/logged-in-successfully/') },
  'login: stays in after reload and in a second tab': async ({ p, c }) => { await netLogin(p); await p.reload(); must(p.url().endsWith('/secure'), 'lost on reload'); const n = await c.newPage(); await n.goto(NET + '/secure'); must(n.url().endsWith('/secure'), 'second tab is out') },
  'login: log out closes the private page': async ({ p }) => { await netLogin(p); await p.click('a[href="/logout"]'); await p.waitForURL('**/login'); await p.goto(NET + '/secure'); must(p.url().endsWith('/login'), 'still in') },
  'login: saved login works after a browser restart': async ({ p, c }) => { await netLogin(p); const f = join(mkdtempSync(join(tmpdir(), 'st-')), 's.json'); await c.storageState({ path: f }); const two = await browser(); try { const n = await (await two.b.newContext({ storageState: f })).newPage(); await n.goto(NET + '/secure'); must(n.url().endsWith('/secure'), 'saved login refused') } finally { two.stop() } },
  'login: two accounts at once stay apart': async ({ b }) => { const [x, y] = await Promise.all(['standard_user', 'visual_user'].map(async u => { const c = await b.newContext(), p = await c.newPage(); await shopLogin(p, u); await p.locator('.inventory_item').first().waitFor(); return { c, p } })); await x.p.locator('.inventory_item button').first().click(); await y.p.reload(); eq([await x.p.locator('.shopping_cart_badge').count(), await y.p.locator('.shopping_cart_badge').count()], [1, 0], 'carts'); eq((await y.c.cookies(SHOP)).find(k => k.name === 'session-username')?.value, 'visual_user', 'account') },
  'login: form with a hidden safety token': async ({ p }) => { await p.goto(QUOTES + '/login'); must((await p.inputValue('[name=csrf_token]')).length > 10, 'no token'); await p.fill('#username', 'someone'); await p.fill('#password', 'anything'); await p.click('input[type=submit]'); await p.locator('a[href="/logout"]').waitFor() },
  'login: one-time code (2FA)': async ({ p }) => {
    await p.goto(TOTP); const t = await p.locator('body').innerText(), mail = t.match(/[\w.+-]+@authenticationtest\.com/)?.[0], pw = t.match(/Password:\s*(\S+)/i)?.[1], key = t.match(/\b[A-Z2-7]{16,32}\b/)?.[0]; must(mail && pw && key, 'the site shows no test account'); await p.fill('#email', mail); await p.fill('#password', pw); await p.locator('input[type=text], input[type=tel], input[type=number]').last().fill(code(key))
    await p.locator('input[type=submit], button[type=submit]').first().click(); await p.getByText(/login success/i).first().waitFor({ timeout: 15000 })
  },
  'login: browser password box (basic and digest)': async ({ b }) => { const c = await b.newContext({ httpCredentials: { username: 'admin', password: 'admin' } }), p = await c.newPage(); for (const k of ['/basic_auth', '/digest_auth']) { await p.goto(NET + k); must(/Congratulations/.test(await p.locator('body').innerText()), k) } await c.close() },
  'login: "sign in with" window': async ({ p }) => { await p.goto(LOCAL + '/app'); const [w] = await Promise.all([p.waitForEvent('popup'), p.click('#go')]); await w.fill('#user', 'kim'); await w.fill('#pw', 'right'); await w.click('button').catch(() => {}); await p.getByText('signed in as kim').waitFor({ timeout: 8000 }) },
  'login: modern app that keeps a token': async ({ p }) => { await p.goto(LOCAL + '/spa'); await p.fill('#user', 'kim'); await p.fill('#pw', 'bad'); await p.click('#in'); await p.getByText('wrong password').waitFor(); await p.fill('#pw', 'right'); await p.click('#in'); await p.getByText('Hello kim').waitFor(); await p.reload(); await p.getByText('Hello kim').waitFor(); await p.click('#out'); await p.locator('#pw').waitFor() },
  'login: form inside a frame': async ({ p }) => { await p.goto(LOCAL + '/framed'); const f = p.frameLocator('#f'); await f.locator('#pw').fill('right'); await f.locator('button').click(); await f.locator('#ok').waitFor(); await p.goto(LOCAL + '/private'); must(await p.locator('#ok').count() === 1, 'cookie from the frame is missing') },
  'login: "remember me" and a login that runs out': async ({ p }) => { await p.goto(LOCAL + '/remember'); await p.goto(LOCAL + '/private'); must(await p.locator('#ok').count() === 1, 'not remembered'); must(!(await p.evaluate(() => document.cookie)).includes('sid'), 'page scripts can read the login cookie'); await p.goto(LOCAL + '/short'); await sleep(2600); await p.goto(LOCAL + '/private'); must(await p.locator('#no').count() === 1, 'still in after it ran out') }
}

const list = Object.entries(cases).filter(([k]) => !only || new RegExp(only).test(k)), score = {}
const todo = Array.from({ length: +rounds }, () => list).flat()
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job; (job = todo.shift());) {
    const [name, run] = job, t = Date.now(); let one, err = ''
    try {
      one = await browser(); const c = await one.b.newContext(), p = await c.newPage(); c.setDefaultTimeout(12000); c.setDefaultNavigationTimeout(25000)
      await Promise.race([run({ b: one.b, c, p }), sleep(70000).then(() => { throw new Error('took over 70 s') })])
    } catch (e) { err = String(e.message).split('\n').filter(l => l.trim()).slice(0, 2).join(' | ').slice(0, 230) }
    one?.stop(); const s = score[name] ??= { ok: 0, n: 0, ms: [], errs: new Set() }; s.n++; if (err) s.errs.add(err); else { s.ok++; s.ms.push(Date.now() - t) }
  }
}))
let good = 0, all = 0
for (const [k] of list) { const s = score[k]; good += s.ok; all += s.n; console.log(`${s.ok === s.n ? 'PASS' : s.ok ? 'SOME' : 'FAIL'} ${s.ok}/${s.n} ${s.ms.length ? (s.ms.sort((a, b) => a - b)[s.ms.length >> 1] / 1000).toFixed(1).padStart(5) + ' s' : '      -'}  ${k}${s.errs.size ? '\n        ' + [...s.errs].join('\n        ') : ''}`) }
console.log(`TOTAL ${good}/${all}`)
process.exit(0)
