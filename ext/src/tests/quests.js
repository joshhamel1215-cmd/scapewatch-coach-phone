// 2.1.1: quest steps. node quests.js <coach.full.js>
const { chromium } = require('/opt/npm-tools/node_modules/playwright'), fs = require('fs'), path = require('path');
const code = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../../coach.full.js'), 'utf8');
const RUN = fs.existsSync(path.join(__dirname, 'run.js')) ? path.join(__dirname, 'run.js') : '/home/claude/phone/ext/src/tests/run.js';
const src = fs.readFileSync(RUN, 'utf8').split('\n');
const mock = new Function(src.slice(src.findIndex(l => l.startsWith('const icon =')), src.findIndex(l => l.startsWith('const base ='))).join('\n') + '\nreturn { skills, bank, M, IT, RD, ACT, opt, row };')();
const { opt, row } = mock; let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
// same markup as the game's _buildQuestTooltipLines: [quest, [step, 'f' if later], ...]
const Q = (...qs) => ({ x: qs.map(([n, m, ...st]) => `<div class="tt-line tt-quest-line" data-quest-line="1">Quest: ${n}</div>` + st.map(s => { const f = /f/.test(s); return `<div class="tt-line tt-quest-line${f ? ' tt-quest-future' : ''}" data-quest-line="1">Step ${parseInt(s)}/${m}: Somewhere</div>`; }).join('')).join('') });
const veil = 'The Veil Threshold', dig = 'The First Dig';
const orc = (n, sel) => opt(`[C] Kill ${n} Fell Orc`, 'Melee 1', { sel });
const page = (cur, rows, extra = '') => `<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#223;margin:0"><div>Idle</div>${mock.skills}${mock.bank([['copper_ore', 5], ['cooked_shrimp', 9000]])}${extra}<div id="q" style="position:fixed;right:10px;bottom:10px">${row([cur], true)}${rows.map(r => row(r, false)).join('')}</div></body>`;
(async () => {
  const br = await chromium.launch();
  const open = async (html, cfg = {}, extraKv = {}) => {
    const c = await br.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 }), p = await c.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (/SWC/.test(m.text())) p.errs.push(m.text()); });
    p.html = html;
    await c.route('**/*', r => { const u = new URL(r.request().url()), J = o => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: p.html });
      if (/mobs\.json/.test(u.pathname)) return J(mock.M); if (/items\.json/.test(u.pathname)) return J(mock.IT); if (/raids\.json/.test(u.pathname)) return J(mock.RD);
      const a = u.pathname.match(/activities\/(\w+)/); if (a && mock.ACT[a[1]]) return J({ activities: mock.ACT[a[1]].map(([i, n, t, x]) => ({ activityId: i, name: `[T${t}] ${n}`, tier: t, levelRequired: Math.max(1, t * 10), successXP: x, failXP: 5 })) });
      return r.fulfill({ status: 404, body: '' }); });
    await p.goto('https://play.scapewatch.com/');
    await p.evaluate(s => new Promise(res => { const r = indexedDB.open('swcoach-mobile', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); for (const [k, v] of Object.entries(s)) t.objectStore('kv').put(v, k); t.oncomplete = () => { r.result.close(); res(); }; }; }), { swCoach: { v: 14, tab: 'plan', collapsed: false, ...cfg }, ...extraKv });
    p.boot = async () => { await p.addScriptTag({ content: code }); await p.waitForTimeout(2500); }; await p.boot();
    p.text = () => p.evaluate(() => { const b = document.getElementById('sw-coach-host').shadowRoot.getElementById('body'); return b.innerText; });
    p.picks = () => p.evaluate(() => [...document.getElementById('sw-coach-host').shadowRoot.querySelectorAll('ol.cp > li')].map(l => ({ pick: l.querySelector('.oc.on em').textContent, tags: [...l.querySelectorAll('.tag.quest,.tag.qdead')].map(x => x.textContent), qln: [...l.querySelectorAll('.qln')].map(x => x.textContent) })));
    return p;
  };
  const orcCur = orc(470, 1), inv = (n, o) => opt(`[T5] Invoke ${n} Radiant Essence`, 'Veilbridge Rift', o), mush = (n, o) => opt(`[C] Kill ${n} Savage Mushroom`, 'Melee 1', o);
  let p, k, t;

  // 1. two quests on one task: later step of one, current step of the other
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '5f'], [dig, 4, '2']))]])); k = await p.picks(); t = await p.text();
  console.log(JSON.stringify(k)); ok(/2\/4/.test(k[0].tags.join()) && !/Veil/.test(k[0].qln.join()) && /First Dig/.test(k[0].qln.join()), 'two quests on one task: shows First Dig step 2, not Veil Threshold');

  // 2. on step 3; step 4 is far down the queue; step 5 is in it too
  const chain = [[orc(100, 1), inv(98, Q([veil, 5, '3']))], [orc(101, 1)], [orc(102, 1)], [orc(103, 1), mush(60, Q([veil, 5, '4f']))]];
  p = await open(page(orcCur, chain)); k = await p.picks(); t = await p.text(); console.log(JSON.stringify(k)); await p.screenshot({ path: '/tmp/chain.png' });
  const tags = k.flatMap(x => x.tags); ok(tags.indexOf('Quest 3/5') === 0 && tags.includes('Quest 4/5'), 'step 3, then step 4 from further down: ' + tags);
  // 3. same, but step 3 isn't there: step 4 and 5 must not be suggested
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '5f']))], [orc(103, 1), mush(60, Q([veil, 5, '4f']))]]), {}, { swQStep: { [veil.toLowerCase()]: { n: 3, t: Date.now() } } });
  k = await p.picks(); t = await p.text(); console.log(JSON.stringify(k)); ok((t.match(/Picked for XP only/g) || []).length === 2, 'and says those are picked for XP only'); ok(!k.some(x => x.tags.length || x.qln.length), 'on step 3, only 4 and 5 in the queue: nothing suggested'); ok(/on step 3 of 5: Veilbridge Rift/.test(t) && /not in your queue yet/.test(t), 'card says you are on step 3');
  // 4. gap: 3 and 5 but no 4
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '3']))], [orc(103, 1), inv(99, Q([veil, 5, '5f']))]])); k = await p.picks(); console.log(JSON.stringify(k));
  ok(k.flatMap(x => x.tags).join() === 'Quest 3/5' && !k.some(x => /5 of 5|Finishes/.test(x.qln.join())), 'steps 3 and 5 without 4: only step 3');
  // 5. one place, first and last step
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '1', '5f']))]])); k = await p.picks(); ok(k[0].tags.join() === 'Quest 1/5', 'step 1 and 5 at one place: step 1 ' + k[0].tags);
  p = await open(page(inv(50, { sel: 1, ...Q([veil, 5, '3']) }), [[orc(103, 1), mush(60, Q([veil, 5, '4f']))], [orc(100, 1), inv(98, Q([veil, 5, '3', '5f']))]])); k = await p.picks(); t = await p.text(); console.log(JSON.stringify(k));
  ok(k.flatMap(x => x.tags).join() === 'Quest 4/5,Quest 5/5', 'current task does 3; then 4, then 5'); ok(/step 3: doing it now → step 4: Task 1 → step 5: Task 2 \(finishes it\)/.test(t), 'card shows the run'); await p.screenshot({ path: '/tmp/run.png' });
  // 6. same step twice
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '3']))], [orc(101, 1), inv(97, Q([veil, 5, '3']))]])); k = await p.picks(); ok(k.flatMap(x => x.tags).length === 1 && k.flatMap(x => x.qln).length === 1, 'same step in two tasks: suggested once');
  // 7. remembers over a reload, moves on when the game finishes the step
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '3']))]])); p.html = page(orcCur, [[orc(100, 1), inv(98)]]); await p.reload(); await p.boot(); await p.waitForTimeout(500);
  const kv = () => p.evaluate(() => new Promise(res => { const r = indexedDB.open('swcoach-mobile', 1); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('swQStep'); g.onsuccess = () => { r.result.close(); res(g.result); }; }; }));
  const vk = veil.toLowerCase(); ok((await kv())?.[vk]?.n === 3, 'step 3 remembered after a reload');
  await p.evaluate(v => { document.body.insertAdjacentHTML('beforeend', `<div class="chat-message chat-msg-game">Quest step: ${v} (3/5)</div>`); }, veil); await p.waitForTimeout(4600); ok((await kv())?.[vk]?.n === 4, 'the game\'s "Quest step (3/5)" line moves it to step 4');
  await p.evaluate(() => { document.querySelectorAll('.uq-row')[1].querySelectorAll('.icon-tooltip')[2].insertAdjacentHTML('beforeend', '<div class="tt-line tt-quest-line">Quest: The Veil Threshold</div><div class="tt-line tt-quest-line tt-quest-future">Step 4/5: x</div>'); }); await p.waitForTimeout(4600);
  ok((await kv())?.[vk] === undefined, 'greyed-out step 4 in the game beats a wrong guess');
  // 8. Quest focus
  p = await open(page(orcCur, [[orc(100, 1), inv(98, Q([veil, 5, '5f']))], [orc(101, 1), inv(97, Q([veil, 5, '3']))]]), { questFocus: vk, questFocusName: veil }); const n = await p.evaluate(() => [...document.getElementById('sw-coach-host').shadowRoot.querySelectorAll('.oc')].filter(b => /Quest focus \+/.test(b.title)).map(b => b.title.split('\n')[0]));
  ok(n.length === 1 && /97/.test(n[0]), 'Quest focus boosts step 3 only: ' + n);
  // 9. long queue stays quick and picks the chain
  const long = Array.from({ length: 10 }, (_, i) => [orc(200 + i, 1), opt(`[T7] Mine ${100 + i} Iridium Ore`, 'Pinegap Crystal'), i === 2 ? mush(60, Q([veil, 5, '4f'])) : i === 7 ? inv(98, Q([veil, 5, '3'])) : i === 9 ? inv(95, Q([veil, 5, '5f'])) : inv(120 + i)]);
  p = await open(page(orcCur, long)); k = await p.picks(); ok(k.flatMap(x => x.tags).join() === 'Quest 3/5,Quest 4/5,Quest 5/5', '10 rows: 3, 4, 5 in order ' + k.flatMap(x => x.tags)); ok(!p.errs.length, 'no errors ' + p.errs.join(' | '));
  await p.evaluate(v => { document.body.insertAdjacentHTML('beforeend', `<div id="uq-sheet" style="position:fixed;left:0;right:0;bottom:0;height:300px;background:#334"><div class="uq-sheet-title">Task 8 · pick one</div>${[...document.querySelectorAll('.uq-row')][8].querySelectorAll('.icon-option').length ? [...[...document.querySelectorAll('.uq-row')][8].querySelectorAll('.tt-name')].map(n => `<div class="uq-sheet-card" style="height:60px;margin:8px"><div class="tt-name">${n.textContent}</div></div>`).join('') : ''}</div>`); }); await p.waitForTimeout(1500);
  const sh = await p.evaluate(() => [...document.getElementById('sw-coach-host').shadowRoot.querySelectorAll('.shk')].map(x => x.textContent)); ok(sh.some(x => /Coach pick · quest 3\/5/.test(x)), 'pick-one list: ' + sh.join(' | '));
  await p.evaluate(() => document.getElementById('uq-sheet').remove());
  for (const tb of await p.evaluate(() => [...document.getElementById('sw-coach-host').shadowRoot.querySelectorAll('[data-t]')].map(x => x.dataset.t))) { await p.evaluate(tb => document.getElementById('sw-coach-host').shadowRoot.querySelector(`[data-t="${tb}"]`).click(), tb); await p.waitForTimeout(700); }
  ok(!p.errs.length, 'every tab opens without errors ' + p.errs.join(' | '));
  console.log(pass, 'passed,', fail, 'failed'); await br.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
