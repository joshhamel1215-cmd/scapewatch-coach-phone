// real extension + pretend GitHub feed
const { chromium } = require('/opt/npm-tools/node_modules/playwright'), fs = require('fs'), cr = require('crypto');
const X = '/tmp/extu'; fs.rmSync(X, { recursive: true, force: true }); fs.cpSync('src', X, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const base = fs.readFileSync('dist/coach-ext.js', 'utf8'), ver = JSON.parse(fs.readFileSync('dist/version.json')).v;
let feed = null; const put = (v, code, sha) => { feed = { v, code, sha: sha || cr.createHash('sha256').update(code).digest('hex'), shell: 1 }; };
const at = v => base.replaceAll(ver, v);
(async () => {
  const c = await chromium.launchPersistentContext('/tmp/pu' + Date.now(), { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${X}`, `--load-extension=${X}`] });
  await c.route('**/*', r => { const u = new URL(r.request().url());
    if (u.host === 'raw.githubusercontent.com') { if (!feed) return r.fulfill({ status: 404, body: 'x' }); const h = { 'access-control-allow-origin': '*' }; return /version/.test(u.pathname) ? r.fulfill({ headers: h, body: JSON.stringify({ v: feed.v, sha: feed.sha, shell: feed.shell }) }) : r.fulfill({ headers: h, body: feed.code }); }
    if (u.protocol === 'chrome-extension:' || u.protocol === 'chrome:') return r.continue();
    return u.pathname === '/' && /scapewatch/.test(u.host) ? r.fulfill({ contentType: 'text/html', body: '<body><div>Idle</div></body>' }) : r.fulfill({ status: 404, body: '' }); });
  const sw = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker', { timeout: 15000 }), id = new URL(sw.url()).host;
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  const go = async () => { await p.goto('https://play.scapewatch.com/'); await p.waitForTimeout(3500); };
  const sync = () => p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot; s.querySelector('[data-t="log"]').click(); s.querySelector('[data-stab="sync"]').click(); return s.getElementById('body').innerText; });
  await go(); ok(await p.evaluate(() => !!document.getElementById('sw-coach-host')), 'switch off: the folder copy runs'); ok(/Allow User Scripts/.test(await sync()), 'switch off: says how to turn it on');
  await sw.evaluate(() => chrome.storage.local.set({ swTest: 1 }));
  const e = await c.newPage(); await e.goto('chrome://extensions/'); await e.evaluate(id => new Promise(r => chrome.developerPrivate.updateExtensionConfiguration({ extensionId: id, userScriptsAccess: true }, r)), id); await e.close(); await p.waitForTimeout(1500);
  const SW = () => c.serviceWorkers()[0], L = k => SW().evaluate(k => chrome.storage.local.get(k), k);
  await go(); ok(/Version 2\.2\.0/.test(await sync()) && !/Allow User/.test(await sync()), 'switch on, nothing newer: folder copy runs');
  put('2.2.1', at('2.2.1')); await go(); let t = await sync(); ok(/Version 2\.2\.1/.test(t), 'one refresh runs the new version'); ok((await L('swcCode')).swcCode.ok === 1, 'and it reported it works');
  ok((await L('swTest')).swTest === 1 && (await L('swCoach')).swCoach, 'saved data is the same storage');
  await p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot; s.querySelector('[data-t="tips"]').click(); }); await p.waitForTimeout(800); ok((await L('swCoach')).swCoach.tab === 'tips', 'settings are saved from the updated version');
  const pop = await SW().evaluate(async () => { const t = [...ports.keys()][0]; return new Promise(r => toCoach(t, { type: 'swc-getplan' }, r)); }); ok(pop && 'ok' in pop, 'the popup can talk to it');
  const cl = await p.evaluate(() => typeof window.__swCoach); ok(cl === 'undefined', 'the game page cannot see the Coach');
  put('2.2.2', at('2.2.2'), 'bad'); await go(); ok(/Version 2\.2\.1/.test(await sync()), 'a broken download is ignored');
  put('2.2.3', 'throw new Error("boom")'); await go(); await go(); await go(); ok(/Version 2\.2\.1/.test(await sync()), 'a version that fails to start is replaced by the last good one'); await p.waitForTimeout(500);
  ok(/2\.2\.3 didn't start/.test(await sync()), 'and it says so');
  put('2.2.4', at('2.2.4')); await go(); ok(/Version 2\.2\.4/.test(await sync()), 'the next good version is picked up');
  put('2.2.5', at('2.2.5')); await p.evaluate(() => document.getElementById('sw-coach-host').shadowRoot.getElementById('upNow').click()); await p.waitForTimeout(2500); ok(/2\.2\.5 is ready/.test(await sync()), 'Check now finds a version while playing');
  // background page stopped and woken
  const b = await c.newPage(); await b.goto('chrome://serviceworker-internals/'); await b.evaluate(() => [...document.querySelectorAll('button.stop')].forEach(x => x.click())); await b.close(); await p.waitForTimeout(3000);
  await p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot; s.querySelector('[data-t="plan"]').click(); }); await p.waitForTimeout(2000); ok((await L('swCoach')).swCoach.tab === 'plan', 'still saves after the background page sleeps');
  feed = null; await go(); ok(/Version 2\.2\.5/.test(await sync()), 'works when GitHub is down');
  ok(!errs.filter(x => !/boom/.test(x)).length, 'no errors ' + errs.join(' | ')); console.log(pass, 'passed,', fail, 'failed'); await c.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
