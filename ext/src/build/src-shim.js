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
// Scapewatch Coach (phone bookmarklet): stands in for the Chrome extension APIs.
// Saved data lives in this browser's IndexedDB for play.scapewatch.com (its own database, separate from the game's).
const chrome = (function () {
  const DB = 'swcoach-mobile', ST = 'kv';
  let cache = null, dbp = null;
  const openDb = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const ready = openDb().then(db => new Promise(res => {
    cache = {};
    const tx = db.transaction(ST, 'readonly'), s = tx.objectStore(ST), rq = s.openCursor();
    rq.onsuccess = () => { const c = rq.result; if (c) { cache[c.key] = c.value; c.continue(); } else res(); };
    rq.onerror = () => res();
  })).catch(() => { cache = cache || {}; });
  const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const pick = keys => {
    if (keys === null || keys === undefined) return clone(cache);
    if (typeof keys === 'string') keys = [keys];
    const out = {};
    if (Array.isArray(keys)) keys.forEach(k => { if (k in cache) out[k] = clone(cache[k]); });
    else Object.keys(keys).forEach(k => { out[k] = k in cache ? clone(cache[k]) : keys[k]; });
    return out;
  };
  const write = (obj, del) => openDb().then(db => {
    const tx = db.transaction(ST, 'readwrite'), s = tx.objectStore(ST);
    if (del) del.forEach(k => s.delete(k)); else Object.keys(obj).forEach(k => s.put(clone(obj[k]), k));
  }).catch(e => console.warn('SWC mobile storage', e));
  const local = {
    get: (keys, cb) => { ready.then(() => cb && cb(pick(keys))); },
    set: (obj, cb) => { ready.then(() => { Object.assign(cache, clone(obj)); write(obj); cb && cb(); }); },
    remove: (keys, cb) => { ready.then(() => { keys = [].concat(keys); keys.forEach(k => delete cache[k]); write(null, keys); cb && cb(); }); }
  };
  // No Chrome sync on the phone page: sync calls just do nothing (the computer's Coach keeps its own data).
  const sync = { get: (k, cb) => { cb && cb({}); }, set: (o, cb) => { cb && cb(); }, remove: (k, cb) => { cb && cb(); } };
  return {
    storage: { local, sync, onChanged: { addListener() {} } },
    runtime: {
      lastError: undefined,
      getManifest: () => ({ version: '2.2.0-phone' }),
      onMessage: { addListener() {} },
      sendMessage(msg, cb) {
        if (msg && msg.type === 'swc-cloud') { swcCloud(msg).then(r => cb && cb(r)); return; }
        // desktop notifications -> the phone's own notification (only if allowed), else nothing
        try {
          if (msg && msg.type === 'swc-notify' && window.Notification && Notification.permission === 'granted') new Notification('Scapewatch Coach: ' + (msg.title || ''), { body: msg.message || '' });
        } catch (e) { /* ignore */ }
      }
    }
  };
})();
