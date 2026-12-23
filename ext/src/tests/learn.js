const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), crypto = require('crypto');
const code = fs.readFileSync(process.argv[2] || 'phone.full.js', 'utf8');
const bk = JSON.parse(fs.readFileSync('/mnt/user-data/uploads/Downloads/scapewatch-coach-backup-2026-12-02.json'));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const icon = id => `<img src="/assets/icons/items/${id}.png">`;
const opt = (name, where, o = {}) => `<div class="icon-option ${o.sel ? 'selected' : ''} ${o.lucky ? 'lucky' : ''}">${o.lucky ? '' : ''}<span class="icon-qty">${o.qty ?? ''}</span><div class="icon-tooltip uq-tooltip" style="display:none"><div class="tt-name"><span>${name}</span></div><div class="tt-line">${where}</div>${o.x || ''}</div></div>`;
const tools = '<div class="uq-stamp uq-tools"><div class="uq-tools-stack">' + ['lucky_stamp', 'bounty_seal', 'masters_writ'].map(t => `<img class="uq-tools-img" src="/assets/icons/items/${t}.png">`).join('') + '</div></div>';
const row = (opts, cur, tl) => `<div class="uq-row" style="height:46px;width:320px"><div class="uq-icon-container">${cur ? '' : '<div class="uq-reroll">↻<div class="icon-tooltip" style="display:none">Reroll row (5 credits) You have 1,205 reroll credits</div></div>'}${opts.join('')}</div>${tl ? tools : ''}</div>`;
const bank = ids => `<div id="tab-bank"><div class="bank-grid">${ids.map(([id, q]) => `<div class="inv-slot bank-slot">${icon(id)}<div class="tooltip" style="display:none"><div class="tt-name">${id}</div><div class="tt-line tt-qty-line">Qty: ${q}</div></div></div>`).join('')}</div></div>`;
const xpT = l => Math.round(3051.94 * (2 ** ((l - 1) / 7) - 1));
const skills = ['life', 'spirit', 'slay', 'heft', 'strike', 'mine', 'smith', 'invoke', 'imbue', 'fish', 'cook', 'forage', 'craft', 'farm', 'brew', 'plunder', 'barter', 'vigor', 'bard', 'discover'].map(s => `<div class="tooltip" style="display:none">${s[0].toUpperCase() + s.slice(1)} Level ${s === 'slay' ? 90 : 72}</div>`).join('');
const html = ({ tl = true, ids }) => `<!DOCTYPE html><meta charset=utf-8><body style="background:#223;margin:0"><div>Idle</div>${skills}${bank(ids)}<div style="position:fixed;right:10px;bottom:10px">${[
  row([opt('[C] Kill 470 Fell Orc', 'Melee 1', { sel: 1, qty: 400 })], true),
  row([opt('[T5] Invoke 276 Radiant Essence', 'Pinegap Crystal (16408)'), opt('[C] Kill 153 Fell Gnoll', 'Melee 1'), opt('[C] Kill 145 Fell Imp', 'Melee 1', { sel: 1 })], false, tl),
  row([opt('[T0] Smith 238 Copper Bar', 'Dustclaw Foundry (152)'), opt('[C] Kill 232 Fell Orc', 'Melee 1'), opt('[C] Kill 187 Fell Ghost', 'Melee 1', { sel: 1 }), opt('[T7] Mine 150 Iridium Ore', 'Pinegap Crystal')], false, tl),
  row([opt('[C] Kill 126 Fell Orc', 'Melee 1'), opt('[C] Kill 128 Feeble Rat', 'Melee 1'), opt('[T5] Invoke 98 Radiant Essence', 'Pinegap Crystal', { sel: 1, lucky: 1 })], false, tl)].join('')}</div></body>`;
const mt = (n, l) => ({ name: n, life: l, spiritXPOnKill: l / 2, slayXPOnKill: l / 2 });
const enc = (n, req, drops) => ({ taskId: n, name: n, nodeId: n.toLowerCase().replace(/ /g, '_'), slayRequired: req, mobs: [{ mobType: n }], rareDrops: drops.map(([i, o]) => ({ itemId: i, oneInChance: o })) });
const M = { mobTypes: Object.fromEntries([['Fell Orc', 900], ['Fell Gnoll', 800], ['Fell Imp', 700], ['Fell Ghost', 900], ['Feeble Rat', 20], ['Fell Greater Demon', 1200], ['Savage Mushroom', 500]].map(([n, l]) => [n, mt(n, l)])),
  encounters: [enc('Fell Orc', 71, [['fell_gem', 500], ['radiant_hat', 300]]), enc('Fell Gnoll', 72, [['fell_gem', 500]]), enc('Fell Imp', 74, [['enchanted_trainers_t4', 900]]), enc('Fell Ghost', 78, [['blazing_hat', 400]]), enc('Feeble Rat', 1, []), enc('Fell Greater Demon', 88, [['culling_knife_t4', 1000], ['enchanted_lens_t4', 1000]]), enc('Savage Mushroom', 50, [['enchanted_trowel_t3', 800]])] };
const IT = { items: Object.fromEntries(['fell_gem', 'radiant_hat', 'enchanted_trainers_t4', 'blazing_hat', 'culling_knife_t4', 'enchanted_lens_t4', 'enchanted_trowel_t3', 'enchanted_notch_t4', 'enchanted_orb_t4'].map(i => [i, { name: i.replace(/_/g, ' '), type: 'gear' }])) };
const RD = { raids: { 3: { id: 'fell', name: 'Fell Dungeon', tier: 4, slayLevelRequired: 70, dropTable: { rare: [{ itemId: 'enchanted_notch_t4', oneInChance: 800 }, { itemId: 'enchanted_orb_t4', oneInChance: 800 }] } }, 9: { id: 'f', name: 'Fortress', dropTable: {} } } };
const ACT = { invoke: [['radiant_essence', 'Radiant Essence', 5, 49]], smith: [['copper_bar', 'Copper Bar', 0, 8]], mine: [['iridium_ore', 'Iridium Ore', 7, 98]] };
const base = Object.entries(bk.swBank.items).slice(0, 60);
const repo = { files: {}, private: true, puts: 0, gets: 0, conflict: 0, status: 0 };
async function device(br, ids, seed, tl) {
  const ctx = await br.newContext({ viewport: { width: 1300, height: 800 } }); const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (/SWC|error/i.test(m.text()) && !/Failed to load/.test(m.text())) p.errs.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url()), J = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (u.host === 'api.github.com') {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      const S = (s, o) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(o) });
      if (r.request().method() === 'OPTIONS') return S(200, {});
      if (repo.status) return S(repo.status, { message: 'x' });
      if (!/^Bearer github_pat_/.test(r.request().headers().authorization || '')) return S(401, {});
      const f = u.pathname.replace(/^\/repos\/josh\/data\/?/, ''); if (f === u.pathname) return S(404, {});
      if (!f) return S(200, { private: repo.private });
      const n = f.replace(/^contents\/devices\/?/, '');
      if (r.request().method() === 'GET') { repo.gets++; if (!n) return Object.keys(repo.files).length ? S(200, Object.entries(repo.files).map(([k, v]) => ({ name: k, sha: v.sha }))) : S(404, {}); return r.fulfill({ status: 200, headers: cors, body: repo.files[n].body }); }
      const b = JSON.parse(r.request().postData()); if (repo.conflict) { repo.conflict--; return S(409, {}); }
      if (repo.files[n] && b.sha !== repo.files[n].sha) return S(422, {});
      const body = Buffer.from(b.content, 'base64').toString('utf8'); repo.puts++; repo.files[n] = { body, sha: crypto.createHash('sha1').update(body).digest('hex') }; return S(201, {});
    }
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html({ ids: base.concat(ids), tl }) });
    if (/mobs\.json/.test(u.pathname)) return J(M); if (/items\.json/.test(u.pathname)) return J(IT); if (/raids\.json/.test(u.pathname)) return J(RD);
    const a = u.pathname.match(/activities\/(\w+)/); if (a && ACT[a[1]]) return J({ activities: ACT[a[1]].map(([i, n, t, x]) => ({ activityId: i, name: `[T${t}] ${n}`, tier: t, levelRequired: Math.max(1, t * 10), successXP: x, failXP: 5 })) });
    return r.fulfill({ status: 404, body: '' });
  });
  await p.goto('https://play.scapewatch.com/');
  if (seed) await p.evaluate(s => new Promise(res => { const r = indexedDB.open('swcoach-mobile', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); for (const [k, v] of Object.entries(s)) t.objectStore('kv').put(v, k); t.oncomplete = () => { r.result.close(); res(); }; }; }), seed);
  p.boot = async () => { await p.addScriptTag({ content: code }); await p.waitForTimeout(1500); };
  await p.boot();
  p.click2 = s => p.evaluate(s => { const e = document.getElementById('sw-coach-host').shadowRoot.querySelector(s); if (!e) throw new Error('no ' + s); e.click(); }, s);
  p.body = () => p.evaluate(() => document.getElementById('sw-coach-host').shadowRoot.getElementById('body').innerText);
  p.kv = k => p.evaluate(k => new Promise(res => { const r = indexedDB.open('swcoach-mobile', 1); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => { r.result.close(); res(g.result); }; }; }), k);
  p.connect = async (name, repoN = 'josh/data', tok = 'github_pat_' + 'a'.repeat(40)) => {
    await p.click2('[data-t="tips"]'); await p.click2('#goSync');
    await p.evaluate(([a, b, c]) => { const q = i => document.getElementById('sw-coach-host').shadowRoot.getElementById(i); for (const [i, v] of [['clRepo', a], ['clTok', b], ['clName', c]]) { q(i).value = v; q(i).dispatchEvent(new Event('input', { bubbles: true })); } q('clGo').click(); }, [repoN, tok, name]);
    await p.waitForTimeout(1500);
  };
  p.sync = async () => { await p.click2('[data-t="log"]'); await p.click2('[data-stab="sync"]'); await p.click2('#clNow'); await p.waitForTimeout(1200); };
  return p;
}
const now = Date.now();
const keep = ({ swDev, swOwn, swPeers, app, saved, ...x }) => x;
(async () => {
  const br = await chromium.launch(); 
  const A = await device(br, [['lucky_stamp', 1], ['bounty_seal', 1], ['masters_writ', 1]], { ...keep(bk), swDev: 'devhome1', swCoach: { ...bk.swCoach, locks: {}, creditValue: 0 } }, true);
  await A.waitForTimeout(9000);
  const st = () => A.evaluate(() => { const r = document.getElementById('sw-coach-host').shadowRoot; return { rr: r.querySelectorAll('.rrh').length, ov: r.getElementById('ov').innerText.replace(/\s+/g, ' ') }; });
  console.log(await st()); await A.screenshot({ path: 't/plan2.png' });
  // reroll: keep the selected option of the marked row, replace the other two
  const which = await A.evaluate(() => { const r = document.getElementById('sw-coach-host').shadowRoot; const c = r.querySelector('.rrh'); if (!c) return -1; const y = c.closest('.qrow').getBoundingClientRect(); const m = y.top + y.height / 2; return [...document.querySelectorAll('.uq-row')].findIndex(e => { const b = e.getBoundingClientRect(); return m >= b.top && m <= b.bottom; }); });
  console.log('marked row', which);
  if (which > 0) { await A.evaluate(w => { const row = document.querySelectorAll('.uq-row')[w]; const o = [...row.querySelectorAll('.icon-option:not(.selected)')]; o[0].querySelector('.tt-name span').textContent = '[T7] Mine 260 Iridium Ore'; o[0].querySelector('.tt-line').textContent = 'Pinegap Crystal'; o[1].querySelector('.tt-name span').textContent = '[C] Kill 210 Fell Greater Demon'; o[1].querySelector('.tt-line').textContent = 'Melee 1'; document.querySelectorAll('.uq-reroll .icon-tooltip').forEach(e => { e.textContent = e.textContent.replace('1,205', '1,200'); }); }, which); await A.waitForTimeout(5000); }
  let tl = (await A.kv('swTips')) || []; console.log(JSON.stringify(tl)); ok(tl.some(x => x.k === 'reroll'), 'a reroll of a marked row is recorded');
  // seal used on the suggested task
  await A.click2('[data-t="tips"]'); const b = await A.body(); const nm = (b.match(/Bounty Seal → (.+)/) || [])[1]; console.log('seal tip', nm);
  await A.evaluate(nm => { for (const o of document.querySelectorAll('.icon-option')) if (o.querySelector('.tt-name').textContent.includes(nm)) { const r = o.closest('.uq-row'); r.querySelectorAll('.icon-option').forEach(x => x.classList.remove('selected')); o.classList.add('selected'); const s = o.querySelector('.tt-name span'); s.textContent = s.textContent.replace(/(\d+)/g, (m, d, i) => i > 4 ? String(2 * m) : m); o.querySelector('.icon-tooltip').insertAdjacentHTML('beforeend', '<div class="tt-line tt-bounty-line">Doubled by the Bounty Seal</div>'); } document.querySelectorAll('.uq-tools-img').forEach(e => { if (/bounty/.test(e.src)) e.remove(); }); }, nm); await A.waitForTimeout(5000);
  tl = (await A.kv('swTips')) || []; console.log(JSON.stringify(tl)); ok(tl.filter(x => x.k === 'tool').length === 1 && tl.find(x => x.k === 'tool').f === 1, 'using the seal where suggested is recorded once');
  await A.waitForTimeout(4500); ok(((await A.kv('swTips')) || []).filter(x => x.k === 'tool').length === 1, 'and not again');
  ok(!/Bounty Seal →/.test(await A.body()), 'used tool is no longer suggested');
  // the coach's pick becomes the current task -> marked as its pick
  await A.evaluate(() => { const rows = document.querySelectorAll('.uq-row'); const src = [...rows[2].querySelectorAll('.icon-option')]; window.__n = src.map(o => o.querySelector('.tt-name').textContent); });
  await A.evaluate(() => { document.querySelectorAll('.uq-tools').forEach(e => e.remove()); }); await A.waitForTimeout(4500); ok(/Used for today/.test(await A.body()), 'all used: says when new ones come');
  const pick = await A.evaluate(() => { const rows = document.querySelectorAll('.uq-row'); rows[0].remove(); const r = document.querySelectorAll('.uq-row')[0]; r.querySelector('.uq-reroll').remove(); r.querySelectorAll('.icon-option:not(.selected)').forEach(e => e.remove()); r.querySelector('.icon-qty').textContent = '145'; return r.querySelector('.tt-name').textContent; });
  await A.waitForTimeout(9000); const s = await A.kv('swSession'); console.log(pick, s.task && s.task.name, s.task && s.task.cp); ok(s.task && (s.task.cp === 0 || s.task.cp === 1), 'a finished pick is labelled as the Coach\'s or yours');
  ok(!A.errs.length, 'no errors ' + A.errs.join('|'));
  // phone size
  await A.setViewportSize({ width: 412, height: 840 }); await A.reload(); await A.boot(); await A.waitForTimeout(2500); await A.click2('[data-t="tips"]'); await A.waitForTimeout(300); await A.screenshot({ path: 't/phone.png' }); await A.click2('#goSync'); await A.waitForTimeout(300); await A.screenshot({ path: 't/phone2.png' });
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });