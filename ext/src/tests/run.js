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
  const seedA = { ...keep(bk), swDev: 'devhome1', swCoach: { ...bk.swCoach, slayWeight: 1.5, locks: {} } };
  const A = await device(br, [['enchanted_trainers_t4', 1], ['culling_knife_t3', 1], ['lucky_stamp', 1], ['bounty_seal', 1], ['masters_writ', 1]], seedA, true);
  const col = await A.kv('swCol'); ok(col['fell imp|enchanted_trainers_t4|1'], 'bank item checks off that monster\'s drop');
  ok(!col['fell greater demon|culling_knife_t4|1'], 'an item you do not own stays unticked');
  const ow = await A.kv('swOwned'); ok(ow.enchanted_trainers_t4 && !ow.raw_shrimp && !ow.gold, 'owned list keeps gear, skips materials (' + Object.keys(ow).length + ')');
  await A.click2('[data-t="tips"]'); let t = await A.body(); console.log('--- tips\n' + t + '\n---');
  ok(/Lucky Stamp →/.test(t) && /Bounty Seal →/.test(t), 'daily tool advice shown'); ok(/Fell Greater Demon/.test(t) && /Better than what you own: T4 culling knife/i.test(t), 'missing upgrade is suggested'); ok(/Fell Dungeon/.test(t) && /~400 runs/.test(t), 'dungeon odds: 2 missing at 1/800 = 400 runs');
  await A.screenshot({ path: 't/tips.png' });
  // connecting
  repo.private = false; await A.connect('Home PC'); ok(/public/.test(await A.body()) && !(await A.kv('swCloud'))?.token, 'a public repo is refused'); repo.private = true;
  await A.connect('Home PC', 'josh/data', 'github_pat_' + 'a'.repeat(40)); ok(repo.puts === 1 && repo.files['devhome1.json'], 'first device saves its file');
  const raw = repo.files['devhome1.json'].body; ok(!/github_pat_/.test(raw) && !/phoneHook/.test(raw), 'the key is never in the shared file'); console.log('file KB', Math.round(raw.length / 1024));
  await A.click2('[data-stab="sync"]'); await A.screenshot({ path: 't/sync.png' });
  const seedB = { swDev: 'devwork1', swCoach: { ...bk.swCoach, slayWeight: 1.1, tab: 'plan', locks: {} }, swMobs: { 'fell imp': { kills: 100, secs: 2000, combat: 50000, slay: 9000, name: 'Fell Imp' }, 'fell orc': { kills: 50, secs: 900, combat: 40000, slay: 9000, name: 'Fell Orc' } }, swTrack: { tasks: [{ t: now - 9e5, s: 'mine', v: 'mine', w: 'Iridium Ore', tier: 7, n: 100, act: 900, xp: 9000, pu: 9, xu: 90, xm: 1, lk: 0, sc: 0, cp: 1 }], walks: [], route: { endBank: { y: 3, n: 1 }, procBank: { y: 1, n: 0 }, log: [] } } };
  const B = await device(br, [['enchanted_orb_t4', 1]], seedB, false);
  await B.connect('Work PC');
  const kA = bk.swMobs['fell imp'].kills;
  ok((await B.kv('swMobs'))['fell imp'].kills === kA + 100, `B has both devices' kills (${kA}+100)`);
  ok((await B.kv('swCoach')).slayWeight === 1.5, 'joining device takes the first device\'s settings');
  ok((await B.kv('swCol'))['fell imp|enchanted_trainers_t4|1'], 'B gets A\'s ticks');
  await A.sync(); ok((await A.kv('swMobs'))['fell imp'].kills === kA + 100 && (await A.kv('swMobs'))['fell orc'].kills === (bk.swMobs['fell orc']?.kills || 0) + 50, 'A gets B\'s kills');
  ok((await A.kv('swTrack')).tasks.some(x => x.w === 'Iridium Ore' && x._d === 'devwork1'), 'A gets B\'s measured tasks');
  ok((await A.kv('swOwned')).enchanted_orb_t4, 'A knows about an item only B has seen');
  for (let i = 0; i < 3; i++) { await A.sync(); await B.sync(); }
  ok((await A.kv('swMobs'))['fell imp'].kills === kA + 100 && (await B.kv('swMobs'))['fell imp'].kills === kA + 100, 'syncing 3 more times counts nothing twice');
  ok((await B.kv('swTrack')).route.endBank.y === bk.swTrack.route.endBank.y + 3 && (await A.kv('swTrack')).route.endBank.y === bk.swTrack.route.endBank.y + 3, 'bank-route learning is shared once');
  const own = JSON.parse(repo.files['devwork1.json'].body); ok(own.swOwn.mobs['fell imp'].kills === 100 && own.swTrack.tasks.length === 1, 'each file holds only that device\'s own results');
  // third device (phone) with its own older settings
  const C = await device(br, [], { swDev: 'devphone', swSyncCfgT: now, swCoach: { ...bk.swCoach, slayWeight: 3 } }, false); await C.connect('Phone');
  ok((await C.kv('swMobs'))['fell imp'].kills === kA + 100 && (await C.kv('swCoach')).slayWeight === 1.5, 'third device gets everything, and does not push its old settings');
  // untick wins
  await C.click2('[data-t="drops"]'); await C.evaluate(() => { const r = document.getElementById('sw-coach-host').shadowRoot; for (const q of ['[data-coltier="Fell"]', '[data-colmob="Fell Imp"]']) { if (!r.querySelector('[data-colkey="fell imp|enchanted_trainers_t4|1"]')) r.querySelector(q)?.click(); } r.querySelector('[data-colkey="fell imp|enchanted_trainers_t4|1"]').click(); });
  await C.sync(); await A.sync(); await A.waitForTimeout(4500); ok(!(await A.kv('swCol'))['fell imp|enchanted_trainers_t4|1'], 'un-ticking on one device sticks on the others, even while the bank holds the item');
  // setting change
  await B.evaluate(() => { const r = document.getElementById('sw-coach-host').shadowRoot; r.getElementById('gear').click(); const e = r.getElementById('sw'); e.value = '1.3'; e.dispatchEvent(new Event('change')); r.getElementById('gear').click(); });
  await B.sync(); await A.sync(); ok((await A.kv('swCoach')).slayWeight === 1.3, 'changing a setting on one device reaches the others'); await A.click2('[data-t="plan"]'); await A.click2('[data-t="log"]'); await B.sync(); ok((await B.kv('swCoach')).slayWeight === 1.3, 'switching tabs does not send old settings back');
  // errors
  await A.click2('[data-t="plan"]'); await A.evaluate(() => { const r = document.getElementById('sw-coach-host').shadowRoot; r.getElementById('gear').click(); const e = r.getElementById('cv'); e.value = '400'; e.dispatchEvent(new Event('change')); r.getElementById('gear').click(); });
  repo.conflict = 1; const p0 = repo.puts; await A.sync(); ok(repo.puts === p0 + 1, 'a clash while saving is retried');
  repo.status = 401; await A.sync(); ok(/wrong or has expired/.test(await A.body()), 'an expired key is explained'); repo.status = 0; await A.sync(); ok(!/expired/.test(await A.body()), 'and it recovers');
  repo.files['evil.json'] = { body: JSON.stringify({ app: 'scapewatch-coach', cloud: 1, swDev: 'evil2', swMobs: {} }), sha: 'z' }; repo.files['junk1.json'] = { body: '[1]', sha: 'y' }; await A.sync(); ok(/On\./.test(await A.body()), 'odd files in the repo are skipped');
  // tips when used
  await B.evaluate(() => 0); ok(true, 'B alive'); await A.reload(); await A.boot(); await A.waitForTimeout(6500); ok((await A.kv('swCloud')).token && (await A.kv('swMobs'))['fell imp'].kills === kA + 100, 'survives a reload');
  for (const [n, p] of [['A', A], ['B', B], ['C', C]]) ok(!p.errs.length, n + ' no errors ' + p.errs.slice(0, 3).join(' | '));
  for (const tb of ['plan', 'goals', 'xp', 'mobs', 'drops', 'bank', 'ov', 'log', 'tips']) { await A.click2(`[data-t="${tb}"]`); if ((await A.body()).length < 20) ok(false, 'tab ' + tb + ' is empty'); }
  ok(!A.errs.length, 'every tab opens ' + A.errs.join('|')); await A.click2('[data-t="plan"]'); await A.screenshot({ path: 't/plan.png' });
  const mob = await A.context().newPage();
  console.log(pass + ' passed, ' + fail + ' failed'); await br.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
