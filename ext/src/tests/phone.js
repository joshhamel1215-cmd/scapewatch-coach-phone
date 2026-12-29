// 2.5.1: the computers' 2.2-2.5 features in the phone build. node phone.js <coach.js> <folder with real game data>
const fs = require('fs'), path = require('path');
const q = fs.readFileSync(path.join(__dirname, 'quests.js'), 'utf8');
// same pretend page and helpers as quests.js, other checks
const G = process.argv[3];   // folder with the game's real mobs.json / items.json / raids.json
const body = q.slice(0, q.indexOf('  // 1. two quests on one task')) + `
  const kill = (n, m) => opt('[C] Kill ' + n + ' ' + m, 'Melee 1', { sel: 1 });
  p = await open(page(orcCur, [[kill(100, 'Fell Orc')], [kill(200, 'Fell Orc')], [kill(150, 'Fell Orc')]])); t = await p.text();
  ok(!/move it|Move \\d/.test(t), 'same monster three times: nothing to move');
  ok(/Weak to/.test(t), 'plan shows what the monster is weak to');
  const bard = opt('[T5] Bard 40 Songs', 'Veilbridge Rift', { sel: 1 }), disc = opt('[T5] Discover 20 Treasure', 'Veilbridge Rift', { sel: 1 });
  let p2 = await open(page(orcCur, [[bard], [disc], [kill(90, 'Fell Orc')]])); t = await p2.text(); ok(!p2.errs.length && t.length > 50, 'Bard and Discover in the queue: a plan, no errors ' + p2.errs);
  const tabs = await p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot, out = {}; s.querySelectorAll('#tabs [data-t]').forEach(b => { b.click(); out[b.dataset.t] = s.getElementById('body').innerText; }); return out; });
  ok(Object.keys(tabs).length >= 7 && Object.values(tabs).every(x => x.length > 20), 'every tab has content: ' + Object.keys(tabs)); ok(/necklace/i.test(tabs.tips) && /Mastery|trial/i.test(tabs.tips), 'Tips has necklaces and the Mastery trial');
  await p.evaluate(() => { const d = document.createElement('div'); d.className = 'modal-overlay'; d.style.cssText = 'position:fixed;inset:0;background:#000a'; d.id = 'mo'; document.body.appendChild(d); }); await p.waitForTimeout(1500);
  const vis = () => p.evaluate(() => { const e = document.getElementById('sw-coach-host').shadowRoot.getElementById('panel'), r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0'; });
  ok(!(await vis()), 'panel hides while a game window is open'); await p.evaluate(() => document.getElementById('mo').remove()); await p.waitForTimeout(1500); ok(await vis(), 'and comes back');
  ok(!p.errs.length, 'no errors ' + p.errs); await br.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });`;
const real = G ? body.replace('(async () => {', `for (const [k, f] of [['M','mobs'],['IT','items'],['RD','raids']]) mock[k] = JSON.parse(fs.readFileSync('${G}/' + f + '.json'));\n(async () => {`) : body;
new Function('require', 'process', '__dirname', 'console', real)(require, process, __dirname, console);
