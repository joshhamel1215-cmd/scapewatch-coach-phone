// 2.4: same-spot Slay tasks keep the queue's order; Extender reminder for a lucky Slay task in the next 3 rows.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const X = '/tmp/exto'; fs.rmSync(X, { recursive: true, force: true }); fs.cpSync(path.join(__dirname, '..'), X, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const src = fs.readFileSync(path.join(__dirname, 'run.js'), 'utf8').split('\n');
const mock = new Function(src.slice(src.findIndex(l => l.startsWith('const icon =')), src.findIndex(l => l.startsWith('const base ='))).join('\n') + '\nreturn { skills, bank, M, IT, RD, ACT, opt, row };')();
const { opt, row } = mock, kill = (q, m, o = {}) => row([opt(`[C] Kill ${q} ${m}`, 'Melee 1', { sel: 1, ...o })], false);
for (const n of ['Dire Lich', 'Savage Lich']) {   // two monsters about 5 s apart on the real map
  mock.M.mobTypes[n] = { ...mock.M.mobTypes['Fell Orc'], name: n };
  mock.M.encounters.push({ ...mock.M.encounters[0], taskId: n, name: n, nodeId: n.toLowerCase().replace(' ', '_'), mobs: [{ mobType: n }], slayRequired: 85 });
}
const page = rows => `<!DOCTYPE html><meta charset=utf-8><body style="background:#223;margin:0"><div>Idle</div>${mock.skills}${mock.bank([['copper_ore', 5], ['cooked_shrimp', 9000]])}<div id="q" style="position:fixed;right:10px;bottom:10px">${row([opt('[C] Kill 470 Fell Orc', 'Melee 1', { sel: 1, qty: 400 })], true)}${rows.join('')}</div></body>`;
(async () => {
  const c = await chromium.launchPersistentContext('/tmp/po' + Date.now(), { channel: 'chromium', headless: true, viewport: { width: 1300, height: 800 }, args: [`--disable-extensions-except=${X}`, `--load-extension=${X}`] });
  const sent = []; let rows = [];
  await c.route('**/*', r => { const u = new URL(r.request().url()), J = o => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (u.protocol === 'chrome-extension:' || u.protocol === 'chrome:') return r.continue();
    if (u.host === 'ntfy.sh') { sent.push(JSON.parse(r.request().postData())); return J({}); }
    if (u.host !== 'play.scapewatch.com') return r.fulfill({ status: 404, body: '' });
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: page(rows) });
    if (/mobs\.json/.test(u.pathname)) return J(mock.M); if (/items\.json/.test(u.pathname)) return J(mock.IT); if (/raids\.json/.test(u.pathname)) return J(mock.RD);
    const a = u.pathname.match(/activities\/(\w+)/); if (a && mock.ACT[a[1]]) return J({ activities: mock.ACT[a[1]].map(([i, n, t, x]) => ({ activityId: i, name: `[T${t}] ${n}`, tier: t, levelRequired: Math.max(1, t * 10), successXP: x, failXP: 5 })) });
    return r.fulfill({ status: 404, body: '' }); });
  const sw = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker', { timeout: 15000 });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async (r, cfg = {}, keep) => { rows = r; if (!keep) { await p.goto('about:blank'); await sw.evaluate(cfg => new Promise(d => chrome.storage.local.clear(() => chrome.storage.local.set({ swCoach: { v: 14, phoneTopic: 't', phoneFix: false, phoneIdle: false, phoneLow: false, ...cfg } }, d))), cfg); } sent.length = 0; await p.goto('https://play.scapewatch.com/'); await p.waitForTimeout(9000); };
  const plan = () => p.evaluate(() => document.getElementById('sw-coach-host').shadowRoot.getElementById('body').innerText);
  const moves = async () => (await plan()).match(/Move \d+ → \d+/g) || [];
  await go([kill(100, 'Fell Orc'), kill(200, 'Fell Orc'), kill(150, 'Fell Orc')]); let m = await moves(); ok(!m.length, 'same monster 100, 200, 150: nothing to move ' + m);
  await go([kill(200, 'Fell Orc'), kill(100, 'Fell Orc')]); m = await moves(); ok(!m.length, 'and 200, 100 too ' + m);
  await go([kill(100, 'Savage Lich'), kill(300, 'Dire Lich'), kill(200, 'Savage Lich')]); m = await moves(); ok(!m.length, 'two monsters next to each other, mixed: nothing to move ' + m);
  await go([kill(100, 'Dire Lich'), kill(100, 'Fell Orc'), kill(200, 'Savage Lich')]); m = await moves(); ok(m.length > 0, 'a far-away monster between them is still moved ' + m);
  await go([kill(100, 'Fell Orc'), row([opt('[T7] Mine 150 Iridium Ore', 'Pinegap Crystal', { sel: 1 })], false), kill(200, 'Fell Orc')]); m = await moves(); ok(m.length > 0, 'a far-away task between them is still moved ' + m);
  // Extender
  const ext = () => sent.filter(x => /Extender/.test(x.title));
  const L = kill(126, 'Fell Ghost', { lucky: 1 }), F = [kill(90, 'Fell Orc'), kill(91, 'Fell Orc'), kill(92, 'Fell Orc'), kill(93, 'Fell Orc')];
  await go([F[0], F[1], F[2], L]); ok(!ext().length, 'row 4: no Extender text yet'); ok(sent.filter(x => /Lucky task/.test(x.title)).length === 1, 'but the usual lucky text');
  await p.evaluate(() => { document.querySelectorAll('.uq-row')[1].remove(); }); await p.waitForTimeout(6000);
  ok(ext().length === 1 && ext()[0].priority === 4, 'moves up to row 3: one text'); console.log(ext().map(x => x.title + ' | ' + x.message));
  await p.evaluate(() => { document.querySelectorAll('.uq-row')[1].remove(); }); await p.waitForTimeout(6000); ok(ext().length === 1, 'row 2: not again');
  rows = [F[1], L]; await go(rows, {}, true); ok(!ext().length, 'refresh: not again');
  await go([L, F[0]]); ok(ext().length === 1 && !sent.some(x => /Lucky task/.test(x.title)), 'straight into row 1: one text, not two');
  await go([L, F[0]], { combat: false }); ok(!sent.length, 'Combat off: no lucky Slay texts ' + JSON.stringify(sent));
  await go([row([opt('[T5] Invoke 98 Radiant Essence', 'Pinegap Crystal', { sel: 1, lucky: 1 })], false)]); ok(!ext().length && sent.length === 1, 'lucky skilling task: no Extender text');
  ok(!errs.length, 'no errors ' + errs.join(' | ')); console.log(pass, 'passed,', fail, 'failed'); await c.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
