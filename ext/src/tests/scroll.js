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
  row([opt('[T7] Bard 200 Sagas','Glowrock Court',{sel:1,qty:200})],true),
  row([opt('[T7] Bard 215 Sagas','Glowrock Court',{sel:1})],false),
  row([opt('[T7] Bard 208 Sagas','Glowrock Court',{sel:1})],false),
  row([opt('[T7] Discover 131 Ruins','Winteredge Venture',{sel:1})],false),
  row([opt('[T7] Discover 105 Ruins','Winteredge Venture',{sel:1})],false)].join('')}</div></body>`;
const mt = (n, l) => ({ name: n, life: l, spiritXPOnKill: l / 2, slayXPOnKill: l / 2 });
const enc = (n, req, drops) => ({ taskId: n, name: n, nodeId: n.toLowerCase().replace(/ /g, '_'), slayRequired: req, mobs: [{ mobType: n }], rareDrops: drops.map(([i, o]) => ({ itemId: i, oneInChance: o })) });
const M = { mobTypes: Object.fromEntries([['Fell Orc', 900], ['Fell Gnoll', 800], ['Fell Imp', 700], ['Fell Ghost', 900], ['Feeble Rat', 20], ['Fell Greater Demon', 1200], ['Savage Mushroom', 500], ['Ancient Lizardman', 870], ['Ancient Orbiter', 900]].map(([n, l]) => [n, mt(n, l)])),
  encounters: [enc('Ancient Lizardman', 90, []), enc('Ancient Orbiter', 85, []), enc('Fell Orc', 71, [['fell_gem', 500], ['radiant_hat', 300]]), enc('Fell Gnoll', 72, [['fell_gem', 500]]), enc('Fell Imp', 74, [['enchanted_trainers_t4', 900]]), enc('Fell Ghost', 78, [['blazing_hat', 400]]), enc('Feeble Rat', 1, []), enc('Fell Greater Demon', 88, [['culling_knife_t4', 1000], ['enchanted_lens_t4', 1000]]), enc('Savage Mushroom', 50, [['enchanted_trowel_t3', 800]])] };
const IT = { items: Object.fromEntries(['fell_gem', 'radiant_hat', 'enchanted_trainers_t4', 'blazing_hat', 'culling_knife_t4', 'enchanted_lens_t4', 'enchanted_trowel_t3', 'enchanted_notch_t4', 'enchanted_orb_t4'].map(i => [i, { name: i.replace(/_/g, ' '), type: 'gear' }])) };
const RD = { raids: { 3: { id: 'fell', name: 'Fell Dungeon', tier: 4, slayLevelRequired: 70, dropTable: { rare: [{ itemId: 'enchanted_notch_t4', oneInChance: 800 }, { itemId: 'enchanted_orb_t4', oneInChance: 800 }] } }, 9: { id: 'f', name: 'Fortress', dropTable: {} } } };
const ACT = { forage: [['silk','Silk',2,17],['fur','Fur',5,49],['dragonhide','Dragonhide',6,69]],  invoke: [['radiant_essence', 'Radiant Essence', 5, 49]], smith: [['copper_bar', 'Copper Bar', 0, 8]], mine: [['iridium_ore', 'Iridium Ore', 7, 98]] };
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

const {readFileSync}=fs;
(async()=>{const br=await chromium.launch();
const A=await device(br,[['enchanted_lens_t1',1]],{...keep(bk),swDev:'devhome1',swCoach:{...bk.swCoach,tab:'tips',locks:{},followClicks:false}},false);
const setScr=l=>A.evaluate(l=>{const g=document.querySelector('.bank-grid');g.querySelectorAll('.tscr').forEach(e=>e.remove());for(const [t,c,n] of l)g.insertAdjacentHTML('beforeend',`<div class="inv-slot bank-slot tscr"><img src="/assets/icons/items/treasure_scroll_t${t}.png"><div class="tooltip" style="display:none"><div class="tt-name">[T${t}] Treasure Scroll</div><div class="tt-line">Steps: ${c} / ${n}</div></div></div>`)},l);
const left=n=>A.evaluate(n=>{document.querySelector('.uq-row .icon-qty').textContent=n},n);
const cur=(name,q)=>A.evaluate(([n,q])=>{const o=document.querySelector('.uq-row .icon-option');o.querySelector('.tt-name span').textContent=n;o.querySelector('.icon-qty').textContent=q},[name,q]);
const W=()=>A.waitForTimeout(8500), sc=async()=>((await A.kv('swTrack')).route||{}).sc;
await setScr([[2,0,2],[5,1,3]]);await W();
let b=await A.body();ok(/hold 2 scrolls with 4 steps left, room for 16 more/.test(b),'reads scrolls, steps and room (2 per tier with 1 lens)');ok(/actions per scroll \(game odds\)\s*34/.test(b),'starts from the game odds: 1 per 34');
const ban=h=>A.evaluate(h=>{const d=document.createElement('div');d.innerHTML=h;const e=d.firstChild;document.body.append(e);setTimeout(()=>e.remove(),2000)},h);
const got=(t,n)=>ban(`<div class="celeb-scroll"><div class="celeb-scroll-title">SCROLL FOUND!</div><div class="celeb-skill-row"><img src="/assets/icons/items/treasure_scroll_t${t}.png"><span>Tier ${t} — ${n} step${n>1?'s':''}</span></div></div>`);
const step=(t,a,n)=>ban(`<div class="celeb-scroll-step"><div>Scroll Step Complete!</div><div><img src="/assets/icons/items/treasure_scroll_t${t}.png"><span>${a} / ${n}</span></div></div>`);
const fin=t=>ban(`<div class="celeb-scroll-complete"><div>TREASURE CHEST!</div><div><img src="/assets/icons/items/treasure_chest_t${t}.png"><span>Tier ${t}</span></div></div>`);
await A.evaluate(()=>{document.querySelector('.bank-grid').style.display='none'});
await left(10);await W();await left(30);await got(7,4);await W();await left(50);await got(2,2);await W();
let s=await sc();console.log(JSON.stringify(s));ok(s.bard[7].got===2&&s.bard[7].n>30&&s.bard[7].n<=40,'counts 2 scrolls from 40 Bard actions, bank closed');
b=await A.body();ok(/hold 4 scrolls with 10 steps/.test(b)&&/Bard T7: actions per scroll \(\d+ measured\)/.test(b),'keeps the number held up to date and shows the average');
await cur('[T7] Discover 100 Ruins','0');await W();await left(30);await step(7,1,4);await step(5,2,3);await W();await left(60);await step(2,2,2);await fin(2);await step(5,3,3);await W();await fin(5);await left(70);await W();
s=await sc();console.log(JSON.stringify(s));ok(s.disc.steps===4&&s.disc.fin===2&&s.disc.n===70,'70 Discover: 4 steps, 2 chests, last step not counted twice');
await fin(2);await W();s=await sc();ok(s.disc.steps===5&&s.disc.fin===3,'a chest without a step banner still counts its step');
b=await A.body();console.log(b.slice(b.indexOf('Scrolls:'),b.indexOf('Scrolls:')+20)||b.slice(0,900));
await A.evaluate(()=>{document.querySelector('.bank-grid').style.display=''});
// planner: full -> Discover first; empty -> Bard first
const steps=async()=>{await A.click2('[data-t="plan"]');await A.waitForTimeout(5000);return A.evaluate(()=>document.getElementById('sw-coach-host').shadowRoot.getElementById('body').innerText)};
const show=t=>console.log(t.slice(0,700));const ord=t=>[...t.matchAll(/(Bard|Discover)\D{0,12}\d+|\d+\s+(Sagas|Ruins)/g)].map(m=>m[0]).slice(0,6);
await cur('[T7] Bard 200 Sagas','197');await setScr([0,1,2,3,4,5,6,7,8].flatMap(t=>[[t,0,Math.ceil((t+1)/2)],[t,0,Math.ceil((t+1)/2)]]));await W();let f=await steps();console.log('FULL');show(f);
ok(/^\s*Discover|Ruins/.test(ord(f)[0]||''),'full: Discover goes first');
await A.click2('[data-t="tips"]');await A.waitForTimeout(500);ok(/do Discover next/.test(await A.body()),'full: says Discover next');
await cur('[T7] Discover 100 Ruins','97');await setScr([]);await W();let e=await steps();console.log('EMPTY',ord(e));ok(/Bard|Sagas/.test(ord(e)[0]||''),'empty: Bard goes first');
ok(!A.errs.length,'no errors '+A.errs);console.log(pass,'passed',fail,'failed');await br.close()})().catch(e=>{console.error(e);process.exit(1)})
