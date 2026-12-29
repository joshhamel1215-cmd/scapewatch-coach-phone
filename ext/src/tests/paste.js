// 2.5.1: the key can be pasted on a phone. node paste.js <coach.js>
const fs = require('fs'), path = require('path'); const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const code = fs.readFileSync(process.argv[2] || path.join(__dirname, '../../../coach.js'), 'utf8');
const src = fs.readFileSync(path.join(__dirname, 'run.js'), 'utf8').split('\n');
const mock = new Function(src.slice(src.findIndex(l => l.startsWith('const icon =')), src.findIndex(l => l.startsWith('const base ='))).join('\n') + '\nreturn { skills, bank, M, IT, RD, ACT, opt, row };')();
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const KEY = 'github_pat_' + 'aB3_'.repeat(20);
(async () => {
  const br = await chromium.launch();
  for (const mode of ['allowed', 'denied', 'junk']) {
    const c = await br.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await c.newPage(), auth = [], errs = [], puts = [];
    p.on('pageerror', e => errs.push(e.message)); let prompted = 0;
    p.on('dialog', d => { prompted++; d.accept(mode === 'junk' ? '' : ' ' + KEY.slice(0, 40) + '\n' + KEY.slice(40) + ' '); });
    await c.route('**/*', r => { const u = new URL(r.request().url()), J = o => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) });
      if (u.host === 'api.github.com') { if (r.request().method() === 'OPTIONS') return J({}); auth.push(r.request().headers().authorization); if (r.request().method() === 'PUT') { puts.push(u.pathname); return J({}); } return J(/contents/.test(u.pathname) ? [] : { private: true }); }
      if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: `<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#223">${mock.skills}${mock.bank([['copper_ore', 5]])}<div id=q style="position:fixed;right:10px;bottom:10px">${mock.row([mock.opt('[C] Kill 470 Fell Orc', 'Melee 1', { sel: 1 })])}</div>` });
      if (/mobs\.json/.test(u.pathname)) return J(mock.M); if (/items\.json/.test(u.pathname)) return J(mock.IT); if (/raids\.json/.test(u.pathname)) return J(mock.RD);
      return r.fulfill({ status: 404, body: '' }); });
    await p.goto('https://play.scapewatch.com/');
    await p.evaluate(([m, K]) => { let t = m === 'junk' ? 'hello' : K; Object.defineProperty(navigator, 'clipboard', { value: { readText: () => m === 'denied' ? Promise.reject(new Error('NotAllowed')) : Promise.resolve(t) } }); window.__clip = v => { t = v; }; }, [mode, KEY]);
    await p.addScriptTag({ content: code }); await p.waitForTimeout(2000);
    const tap = s => p.locator('#sw-coach-host ' + s).first().click();
    await p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot; s.querySelector('[data-t="log"]').click(); s.querySelector('[data-stab="sync"]').click(); });
    await tap('[data-paste="clTok"]'); await p.waitForTimeout(300);
    const v = await p.evaluate(() => { const s = document.getElementById('sw-coach-host').shadowRoot, e = s.getElementById('clTok'); return { v: e.value, type: e.type, dots: getComputedStyle(e).webkitTextSecurity, fl: s.getElementById('flash').textContent }; });
    if (mode === 'junk') { ok(v.v === '' && /isn't a GitHub key/.test(v.fl), 'junk refused with a clear message'); await c.close(); continue; }
    ok(v.v === KEY, mode + ': key lands in the box'); ok(v.type === 'text' && v.dots === 'disc', 'plain box, shown as dots'); ok(mode === 'allowed' ? !prompted : prompted === 1, mode + ': falls back to the browser box only when needed');
    await p.waitForTimeout(5000); await p.screenshot({ path: '/tmp/paste-' + mode + '.png' });
    await p.locator('#sw-coach-host #clRepo').fill('josh/data'); await tap('#clGo'); await p.waitForTimeout(1500);
    ok(auth.length > 1 && auth.every(a => a === 'Bearer ' + KEY) && puts.length === 1, mode + ': connects and saves with the exact key');
    const t = await p.evaluate(() => document.getElementById('sw-coach-host').shadowRoot.getElementById('body').innerText); ok(/\(this device\)/.test(t) && !t.includes(KEY), 'shows connected, key not on screen'); ok(!errs.length, 'no errors ' + errs);
    await c.close();
  }
  await br.close(); process.exit(fail ? 1 : 0);
})();
