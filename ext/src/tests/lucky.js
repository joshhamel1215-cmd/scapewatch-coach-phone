// 2.7: lucky tasks kept apart, one-time XP left out of XP/hr. node lucky.js <coach.js> [folder with devices/*.json]
const { chromium } = require('/opt/npm-tools/node_modules/playwright'), fs = require('fs'), path = require('path');
const code = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../../coach.full.js'), 'utf8'), DEV = process.argv[3];
const src = fs.readFileSync(path.join(__dirname, 'run.js'), 'utf8').split('\n');
const mock = new Function(src.slice(src.findIndex(l => l.startsWith('const icon =')), src.findIndex(l => l.startsWith('const base ='))).join('\n') + '\nreturn { bank, M, IT, RD, ACT, opt, row };')();
const { opt, row } = mock; let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SK = ['life', 'spirit', 'slay', 'heft', 'strike', 'mine', 'smith', 'fish', 'cook', 'craft', 'alms', 'vigor', 'luck'];
const T = [mock.M, mock.IT, mock.RD];
(async () => {
  const br = await chromium.launch({ channel: 'chromium' });
  const open = async (seed, cur) => {
    const p = await (await br.newContext({ viewport: { width: 1300, height: 900 } })).newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    const sk = SK.map(s => `<div class="tooltip" id="sk-${s}" style="display:none">${s[0].toUpperCase() + s.slice(1)} Level 70 2,900,000 / 3,122,122 XP</div>`).join('');
    const html = `<!DOCTYPE html><meta charset=utf-8><body style="background:#223;margin:0"><div>Idle</div>${sk}${mock.bank([['copper_ore', 5], ['cooked_shrimp', 9000]])}<div id=q style="position:fixed;right:10px;bottom:10px">${cur}${row([opt('[C] Kill 100 Fell Orc', 'Melee 1', { sel: 1 }), opt('[T7] Mine 150 Iridium Ore', 'Pinegap Crystal')])}${row([opt('[C] Kill 100 Fell Orc', 'Melee 1', { sel: 1, lucky: 1 })])}</div></body>`;
    await p.route('**/*', r => { const u = new URL(r.request().url()), J = o => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
      if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html }); if (/mobs\.json/.test(u.pathname)) return J(mock.M); if (/items\.json/.test(u.pathname)) return J(mock.IT); if (/raids\.json/.test(u.pathname)) return J(mock.RD);
      const a = u.pathname.match(/activities\/(\w+)/); if (a && mock.ACT[a[1]]) return J({ activities: mock.ACT[a[1]].map(([i, n, t, x]) => ({ activityId: i, name: `[T${t}] ${n}`, tier: t, levelRequired: Math.max(1, t * 10), successXP: x, failXP: 5 })) });
      return r.fulfill({ status: 404, body: '' }); });
    await p.goto('https://play.scapewatch.com/'); if (seed) await p.evaluate(({ k, v }) => { for (const [a, b] of Object.entries(v)) localStorage.setItem(k + a, JSON.stringify(b)); }, { k: PRE, v: seed });
    await p.evaluate(c => { const s = document.createElement('script'); s.textContent = c; document.head.appendChild(s); }, code); return p;
  };
  const PRE = 'swc:';
  // add XP to skills and set the running task's counter
  const step = (p, add, qty) => p.evaluate(({ add, qty }) => { window.__x = window.__x || {}; for (const [s, d] of Object.entries(add)) { __x[s] = (__x[s] || 2900000) + d; document.getElementById('sk-' + s).textContent = `${s[0].toUpperCase() + s.slice(1)} Level 70 ${__x[s].toLocaleString('en-US')} / 3,122,122 XP`; } if (qty !== undefined) document.querySelector('#q .uq-row .icon-qty').textContent = qty; }, { add, qty });
  const tab = (p, t) => p.evaluate(t => { const s = document.getElementById('sw-coach-host').shadowRoot; s.querySelector(`[data-t="${t}"]`).click(); return s.getElementById('body').innerText; }, t);
  const setCur = (p, h) => p.evaluate(h => { document.querySelector('#q .uq-row').outerHTML = h; }, h);
  const runTask = async (p, n0, perTick, add, ticks) => { for (let i = 1; i <= ticks; i++) { await step(p, add, n0 + i * perTick); await p.waitForTimeout(4000); } };
  const kill = (l, q) => row([opt('[C] Kill 470 Fell Orc', 'Melee 1', { sel: 1, qty: q, lucky: l })], true);
  let p = await open(null, kill(0, 100)); await p.waitForTimeout(26000);
  await runTask(p, 100, 1, { slay: 400, strike: 600 }, 12);
  await step(p, { alms: 5000, craft: 9000 }); await p.waitForTimeout(4500);
  let t = await tab(p, 'xp'); ok(/One-time XP[^]*Craft 9,000[^]*Alms 5,000/i.test(t), 'Alms donation and crafting during a fight are one-time XP'); ok(!/\nAlms\s/.test(t), 'and not in the skill table');
  await setCur(p, kill(1, 200)); await p.waitForTimeout(4500); await runTask(p, 200, 1, { slay: 800, strike: 800 }, 12); await p.waitForTimeout(4500);
  t = await tab(p, 'mobs'); const line = n => (t.match(new RegExp('\\n' + n.replace(/[()]/g, '\\$&') + '\\s+(\\d+)\\s+([\\d.,]+)\\s+([\\d.,]+)')) || []).slice(1).map(Number); const a = line('Fell Orc'), b = line('Fell Orc (lucky)');
  console.log('normal', a, 'lucky', b); ok(a[1] > 330 && a[1] < 450, 'normal Slay per kill stays ~400: ' + a[1]); ok(b[1] > 700 && b[1] < 900, 'lucky on its own line ~800: ' + b[1]);
  t = await tab(p, 'xp'); ok(/Lucky tasks: [\d.]+k XP/.test(t), 'XP tab shows the lucky part'); console.log(t.slice(0, 420));
  // skilling: a craft pay-out in the task's own skill
  await setCur(p, row([opt('[T0] Smith 300 Copper Bar', 'Dustclaw Foundry (152)', { sel: 1, qty: 10 })], true)); await p.waitForTimeout(9000); await runTask(p, 10, 2, { smith: 26 }, 3); await step(p, { smith: 8026 }, 18); await p.waitForTimeout(4500);
  t = await tab(p, 'xp'); ok(/One-time XP[^]*Smith 8,0/.test(t), 'forging gear during a Smith task: the lump is one-time XP'); ok(!p.errs.length, 'no errors ' + p.errs);
  for (const x of ['plan', 'log', 'goals', 'tips']) { const y = await tab(p, x); ok(y.length > 20, x + ' tab opens'); }
  await br.close(); console.log(pass, 'passed,', fail, 'failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
