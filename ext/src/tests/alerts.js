// 2.3: phone texts for new items / lucky tasks, and hiding while a game app is open. Real extension, pretend game + ntfy.
// Run from ext/src: NODE_PATH=<playwright's node_modules> node tests/alerts.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const X = '/tmp/exta'; fs.rmSync(X, { recursive: true, force: true }); fs.cpSync(path.join(__dirname, '..'), X, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const src = fs.readFileSync(path.join(__dirname, 'run.js'), 'utf8').split('\n');
// the pretend game page and data come from run.js
const mock = new Function(src.slice(src.findIndex(l => l.startsWith('const icon =')), src.findIndex(l => l.startsWith('const base ='))).join('\n') + '\nreturn { html, M, IT, RD, ACT, opt, row };')();
const extra = `<style>.modal-overlay{position:fixed;inset:0;background:#000a}</style><div class="modal-overlay" style="display:none"><div class="modal-container">Bank</div></div>
<div id="dashboard-panel" style="display:none;position:fixed;right:0;bottom:0;width:700px;height:400px;background:#111"></div><div class="chat-message-area"></div>`;
mock.IT.items.silk_x = { name: 'Silk Thread', type: 'gear' };
(async () => {
  const c = await chromium.launchPersistentContext('/tmp/pa' + Date.now(), { channel: 'chromium', headless: true, viewport: { width: 1300, height: 800 }, args: [`--disable-extensions-except=${X}`, `--load-extension=${X}`] });
  const sent = [];
  await c.route('**/*', r => { const u = new URL(r.request().url()), J = o => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (u.protocol === 'chrome-extension:' || u.protocol === 'chrome:') return r.continue();
    if (u.host === 'ntfy.sh') { sent.push(JSON.parse(r.request().postData())); return J({}); }
    if (u.host !== 'play.scapewatch.com') return r.fulfill({ status: 404, body: '' });
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: mock.html({ ids: [['copper_ore', 5]] }).replace('</body>', extra + '</body>') });
    if (/mobs\.json/.test(u.pathname)) return J(mock.M); if (/items\.json/.test(u.pathname)) return J(mock.IT); if (/raids\.json/.test(u.pathname)) return J(mock.RD);
    const a = u.pathname.match(/activities\/(\w+)/); if (a && mock.ACT[a[1]]) return J({ activities: mock.ACT[a[1]].map(([i, n, t, x]) => ({ activityId: i, name: `[T${t}] ${n}`, tier: t, levelRequired: Math.max(1, t * 10), successXP: x, failXP: 5 })) });
    return r.fulfill({ status: 404, body: '' }); });
  const sw = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker', { timeout: 15000 });
  await sw.evaluate(() => chrome.storage.local.set({ swCoach: { v: 14, phoneTopic: 'test-topic', phoneLucky: false, phoneFix: false, phoneIdle: false, phoneLow: false } }));
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async () => { await p.goto('https://play.scapewatch.com/'); await p.waitForTimeout(9000); };
  const chat = (t, ch = 'game') => p.evaluate(([t, ch]) => { const e = document.createElement('div'); e.className = 'chat-message chat-msg-' + ch; e.innerHTML = '<span class="chat-timestamp">[14:55] </span><span>★ </span><span></span>'; e.lastChild.textContent = t; document.querySelector('.chat-message-area').append(e); }, [t, ch]);
  const of = k => sent.filter(x => x.title.includes(k)).map(x => x.message);
  await go();
  ok(of('Lucky').length === 1 && /Radiant Essence/.test(of('Lucky')[0]), 'one text for the T5 lucky task: ' + JSON.stringify(sent));
  await chat('New Collection! Received [T4] radiant hat as a Fell Orc drop. +710 Luck XP');
  await chat('New Collection! Received [T4] fell gem as a Fell Orc drop. +710 Luck XP');
  await chat('New Collection! Received enchanted orb t4 as a Fell Dungeon drop.');
  await chat('New Collection! Received a SHINY Telescope from a task completion. +10 Luck XP');
  await chat('New Collection! Completed the quest: Test. +10 Luck XP');
  await chat('New Collection! Received Clan Thing as a Fell Imp drop.', 'clan');
  await p.waitForTimeout(9000);
  const it = of('New item'); console.log(it);
  ok(it.length === 3, 'three texts: unique, raid, shiny; not the shared gem, a quest or a clan mate');
  ok(it.some(x => /radiant hat from Fell Orc \(1\/1\)/.test(x)), 'monster item with progress'); ok(it.some(x => /orb t4 from Fell Dungeon$/.test(x)), 'raid item'); ok(it.some(x => /SHINY Telescope from task completion/.test(x)), 'shiny');
  const col = (await sw.evaluate(() => chrome.storage.local.get('swCol'))).swCol || {}; ok(Object.keys(col).some(k => /radiant_hat/.test(k)), 'ticked off in the collection');
  // chat redrawn (filter switched)
  await p.evaluate(() => { const a = document.querySelector('.chat-message-area'); a.innerHTML = a.innerHTML; }); await p.waitForTimeout(5000); ok(of('New item').length === 3, 'redrawn chat sends nothing');
  // second lucky task of a low tier, then one of T5
  const addRow = (n, w) => p.evaluate(h => { const l = document.querySelectorAll('.uq-row'); l[l.length - 1].insertAdjacentHTML('afterend', h); }, mock.row([mock.opt(n, w, { sel: 1, lucky: 1 })], false, false));
  await addRow('[T0] Smith 99 Copper Bar', 'Dustclaw Foundry (152)'); await p.waitForTimeout(6000); ok(of('Lucky').length === 1, 'a T0 lucky task sends nothing');
  await addRow('[T7] Mine 150 Iridium Ore', 'Pinegap Crystal'); await p.waitForTimeout(6000); ok(of('Lucky').length === 2 && /Iridium/.test(of('Lucky')[1]), 'a T7 one does, right after another text');
  // hiding
  const vis = () => p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot, v = e => !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); return { marks: [...s.getElementById('ov').children].filter(v).length, all: s.getElementById('ov').children.length, panel: v(s.getElementById('panel')), hud: v(s.getElementById('hud')) }; });
  const modal = d => p.evaluate(d => { document.querySelector('.modal-overlay').style.display = d; }, d);
  let v = await vis(); console.log(v); ok(v.marks > 0 && v.panel, 'marks and panel showing');
  await p.screenshot({ path: '/tmp/a1.png' });
  await modal('flex'); await p.waitForTimeout(120); v = await vis(); ok(!v.marks && !v.panel && !v.hud, 'app open: all gone at once ' + JSON.stringify(v)); await p.screenshot({ path: '/tmp/a2.png' });
  await p.waitForTimeout(5000); v = await vis(); ok(!v.marks && !v.panel, 'still gone after redraws');
  await modal('none'); await p.waitForTimeout(1200); v = await vis(); ok(v.marks > 0 && v.panel, 'back when closed');
  await p.evaluate(() => { document.getElementById('dashboard-panel').style.display = 'flex'; }); await p.waitForTimeout(1500); v = await vis(); ok(v.marks === 0 && v.panel, 'Dashboard over the queue hides those marks, not the panel ' + JSON.stringify(v));
  await p.evaluate(() => { const d = document.getElementById('dashboard-panel'); d.style.cssText += ';right:auto;left:0;bottom:auto;top:0;width:300px;height:200px'; }); await p.waitForTimeout(1500); v = await vis(); ok(v.marks > 0, 'Dashboard elsewhere hides nothing on the queue');
  await p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot; (s.querySelector('[data-t="overlay"]') || s.querySelector('[data-t="ov"]')).click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('sw-coach-host').shadowRoot.querySelector('[data-ovk="hidePanelOnApps"]').click()); await modal('flex'); await p.waitForTimeout(900); v = await vis(); ok(!v.marks && v.panel, 'panel can be kept');
  const n = sent.length; await p.waitForTimeout(500); await go(); ok(of('Lucky').length === 2, 'refresh does not repeat the lucky text');
  ok(!errs.length, 'no errors ' + errs.join(' | ')); console.log(pass, 'passed,', fail, 'failed'); await c.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
