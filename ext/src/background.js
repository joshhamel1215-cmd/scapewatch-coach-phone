// Shows desktop notifications for the Scapewatch Coach panel; clicking one jumps back to the game tab.
const tabFor = {}, handlers = [];
const onMsg = f => { handlers.push(f); chrome.runtime.onMessage.addListener(f); };
onMsg((msg, sender) => {
  if (!msg || msg.type !== 'swc-notify') return;
  chrome.notifications.create('', {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'Scapewatch Coach: ' + String(msg.title || '').slice(0, 60),
    message: String(msg.message || '').slice(0, 250),
    priority: 1
  }, id => { if (sender.tab) tabFor[id] = { tabId: sender.tab.id, windowId: sender.tab.windowId }; });
});
chrome.notifications.onClicked.addListener(id => {
  const t = tabFor[id];
  if (!t) return;
  chrome.tabs.update(t.tabId, { active: true });
  chrome.windows.update(t.windowId, { focused: true });
  toCoach(t.tabId, { type: 'swc-show' }, () => {});
  chrome.notifications.clear(id);
});

// 1.22: phone alerts. Posts the alert to the player's own ntfy.sh topic (JSON publish, so emoji are fine) and/or a
// Discord webhook. Only sent when you set them up.
onMsg((msg, sender, reply) => {
  if (!msg || msg.type !== 'swc-phone') return;
  const title = String(msg.title || '').slice(0, 120), message = String(msg.message || '').slice(0, 1500);
  const jobs = [];
  const topic = String(msg.topic || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (topic) {
    jobs.push(fetch('https://ntfy.sh/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, title, message, priority: msg.high ? 4 : 3, tags: ['crossed_swords'], click: 'https://play.scapewatch.com/' })
    }).then(r => (r.ok ? 'ntfy ok' : Promise.reject('ntfy ' + r.status))));
  }
  const hook = String(msg.hook || '');
  if (/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(hook)) {
    jobs.push(fetch(hook, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: `**${title}**\n${message}`.slice(0, 1900) })
    }).then(r => (r.ok ? 'discord ok' : Promise.reject('discord ' + r.status))));
  }
  if (!jobs.length) { reply({ ok: false, err: 'no topic or webhook set' }); return; }
  Promise.allSettled(jobs).then(rs => {
    const bad = rs.filter(r => r.status === 'rejected').map(r => String(r.reason));
    reply({ ok: bad.length < rs.length, err: bad.join(', ') });
  });
  return true;   // answer comes later
});

// 1.18: self-update for the unpacked install. When the game page loads, the Coach asks here whether the files on disk
// are newer than what Chrome is running (manifest version). If so, the extension reloads itself and then refreshes the
// game tab once, so dropping new files into the folder + pressing F5 on the game is all an update needs.
onMsg((msg, sender) => {
  if (!msg || msg.type !== 'swc-checkupdate') return;
  fetch(chrome.runtime.getURL('manifest.json') + '?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.json())
    .then(m => {
      if (!m || !m.version || m.version === chrome.runtime.getManifest().version) return;
      chrome.storage.local.set({ swcReloadTab: sender.tab ? sender.tab.id : null }, () => chrome.runtime.reload());
    })
    .catch(() => {});
});
chrome.runtime.onInstalled.addListener(d => {
  if (d.reason !== 'update') return;
  chrome.storage.local.get('swcReloadTab', r => {
    const id = r && r.swcReloadTab;
    chrome.storage.local.remove('swcReloadTab');
    if (id) chrome.tabs.reload(id, () => void chrome.runtime.lastError);
  });
});

// 2.1: cloud sharing. Talks only to api.github.com, and only to the coach's "devices" folder in the repo you connected.
function swcCloud(msg) {
  const repo = String(msg.repo || ''), path = String(msg.path || ''), method = msg.method === 'PUT' ? 'PUT' : 'GET';
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !/^(|devices|devices\/[A-Za-z0-9_-]+\.json)$/.test(path)) return Promise.resolve({ status: 0, err: 'bad request' });
  const isFile = /\.json$/.test(path);
  return fetch('https://api.github.com/repos/' + repo + (path ? '/contents/' + path : ''), {
    method, cache: 'no-store', credentials: 'omit',
    headers: { Authorization: 'Bearer ' + msg.token, Accept: isFile && method === 'GET' ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: method === 'PUT' ? JSON.stringify(msg.body) : undefined
  }).then(async r => {
    let j = null; try { j = await r.json(); } catch (e) { /* empty answer */ }
    if (!path && j) j = { private: j.private };                                       // connecting: all we need to know
    else if (method === 'PUT') j = null;
    else if (Array.isArray(j)) j = j.map(f => ({ name: f.name, sha: f.sha }));
    return { status: r.status, json: j };
  }).catch(e => ({ status: 0, err: String(e.message || e) }));
}
onMsg((msg, sender, reply) => {
  if (!msg || msg.type !== 'swc-cloud') return;
  swcCloud(msg).then(reply);
  return true;   // answer comes later
});

// 2.2: automatic updates. The Coach itself is one file in your public GitHub repo; this page downloads new versions,
// keeps the last one that worked, and starts it on the game tab. It needs "Allow User Scripts" switched on (once) on the
// extension's Details page. Without it, or if a new version doesn't start, the copy in this folder runs instead.
const FEED = 'https://raw.githubusercontent.com/joshhamel1215-cmd/scapewatch-coach-phone/main/ext/';
const SHELL = 1, FILES = ['worlddata.js', 'questdata.js', 'planner.js', 'content.js'];
const own = () => chrome.runtime.getManifest().version;
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const getL = k => chrome.storage.local.get(k), setL = o => chrome.storage.local.set(o);
const ports = new Map();
let checking = null;
async function scriptsOn() { try { await chrome.userScripts.getScripts(); return typeof chrome.userScripts.execute === 'function'; } catch (e) { return false; } }
async function getUpdate() {
  const { swcCode: cur, swcBad: bad } = await getL(['swcCode', 'swcBad']), note = o => setL({ swcFeed: { t: Date.now(), ...o } });
  try {
    const v = await (await fetch(FEED + 'version.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })).json();
    if (!/^\d+(\.\d+){1,3}$/.test(v.v)) throw new Error('odd version file');
    if (v.shell > SHELL) return void await note({ latest: v.v, install: 1 });
    if (v.v === bad || !newer(v.v, cur && newer(cur.v, own()) ? cur.v : own())) return void await note({ latest: v.v });
    const code = await (await fetch(FEED + 'coach-ext.js?v=' + v.v, { cache: 'no-store', credentials: 'omit' })).text();
    const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (sha !== v.sha) throw new Error('the download was not complete');   // GitHub can serve old and new files for a few minutes
    await setL({ swcCode: { v: v.v, code, ok: 0, starts: 0 }, ...(cur && cur.ok ? { swcPrev: cur } : {}) });
    await note({ latest: v.v });
    for (const p of ports.values()) post(p, { ask: 'n', msg: { type: 'swc-newver', v: v.v } });
  } catch (e) { await note({ err: String(e.message || e) }); }
}
const check = () => checking || (checking = getUpdate().finally(() => { checking = null; }));
const inTab = (tabId, code) => chrome.userScripts.execute({ target: { tabId }, js: [{ code }], world: 'USER_SCRIPT', injectImmediately: true });
async function boot(tabId) {
  if (await scriptsOn()) {
    await Promise.race([check(), new Promise(r => setTimeout(r, 4000))]);   // so one refresh is enough for a new version
    let { swcCode: c, swcPrev: p } = await getL(['swcCode', 'swcPrev']);
    if (c && !c.ok && c.starts >= 2) { await setL({ swcBad: c.v, swcCode: p || null }); c = p; }   // never came up: back to the last good one
    if (c && newer(c.v, own())) {
      if (!c.ok) await setL({ swcCode: { ...c, starts: (c.starts || 0) + 1 } });
      try { await chrome.userScripts.configureWorld({ messaging: true }); const r = await inTab(tabId, c.code); if (!(r && r[0] && r[0].error)) return; } catch (e) { /* use the folder's copy */ }
    }
  }
  await chrome.scripting.executeScript({ target: { tabId }, files: FILES });
}
onMsg((msg, sender, reply) => {
  if (!msg) return;
  if (msg.type === 'swc-boot' && sender.tab) { boot(sender.tab.id).then(() => reply({ ok: true }), e => reply({ ok: false, err: String(e) })); return true; }
  if (msg.type === 'swc-alive') { getL('swcCode').then(({ swcCode: c }) => { if (c && c.v === msg.v && !c.ok) return setL({ swcCode: { ...c, ok: 1 } }); }); return; }
  if (msg.type === 'swc-upstate') { (async () => { if (msg.check) await check(); const { swcFeed: f, swcBad: bad } = await getL(['swcFeed', 'swcBad']); reply({ on: await scriptsOn(), feed: f || null, bad: bad || null, folder: own() }); })(); return true; }
});
// the popup and notifications talk to the Coach whichever way it runs
const post = (p, m) => { try { p.postMessage(m); } catch (e) { /* tab gone */ } };
const asks = new Map(); let askN = 0;
function toCoach(tabId, msg, cb) {
  const p = ports.get(tabId);
  if (!p) { chrome.tabs.sendMessage(tabId, msg, r => { void chrome.runtime.lastError; cb(r); }); return; }
  const id = ++askN; asks.set(id, cb); post(p, { ask: id, msg }); setTimeout(() => { if (asks.delete(id)) cb(); }, 3000);
}
onMsg((msg, sender, reply) => { if (msg && msg.type === 'swc-relay' && !sender.tab) { toCoach(msg.tabId, msg.msg, r => reply(r || null)); return true; } });
if (chrome.runtime.onUserScriptConnect) chrome.runtime.onUserScriptConnect.addListener(port => {
  const tab = port.sender && port.sender.tab; if (!tab || !/^https:\/\/play\.scapewatch\.com\//.test(port.sender.url || '')) { port.disconnect(); return; }
  ports.set(tab.id, port); port.onDisconnect.addListener(() => { if (ports.get(tab.id) === port) ports.delete(tab.id); });
  port.onMessage.addListener(m => {
    if (m.ans) { const cb = asks.get(m.ans); if (cb) { asks.delete(m.ans); cb(m.r); } return; }
    if (m.st) {
      if (!['local', 'sync'].includes(m.st) || !['get', 'set', 'remove'].includes(m.op)) return;
      chrome.storage[m.st][m.op](m.arg).then(r => post(port, { id: m.id, r }), e => post(port, { id: m.id, err: String(e.message || e) }));
      return;
    }
    let done = false; const rep = r => { if (!done) { done = true; post(port, { id: m.id, r }); } };
    let later = false; for (const h of handlers) if (h(m.msg, port.sender, rep) === true) later = true;
    if (!later) rep();
  });
});
chrome.storage.onChanged.addListener((ch, area) => { if (area !== 'sync') return; for (const p of ports.values()) post(p, { changed: ch, area }); });
