  // ---------- 2.1: cloud sharing (your own private GitHub repo) ----------
  // Every device writes ONE file, devices/<device id>.json, and reads the others'. Nobody writes anyone else's file, so
  // nothing gets overwritten; counts go through mergeBackup(), which replaces a device's earlier numbers with its newest
  // ones, so nothing is counted twice. The key stays in this browser: it is never in backups, settings sync or the files.
  let cloud = { repo: '', token: '', name: '', joined: false, seen: {}, sig: '', devs: {}, lastPull: 0, lastPush: 0 };
  const cst = { busy: false, err: '', ok: null, next: 0, dirty: false, form: {}, got: '' };
  const cloudOn = () => !!(cloud.repo && cloud.token);
  const saveCloud = () => set({ swCloud: cloud });
  const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
  const DEV_RE = /^[A-Za-z0-9_-]{4,40}$/;
  function hashStr(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  const b64 = s => { const u = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < u.length; i += 8192) o += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(o); };
  function cloudCall(method, path, body, cred) {
    const c = cred || cloud;
    return new Promise(res => {
      let done = false; const fin = r => { if (!done) { done = true; res(r || { status: 0, err: 'no answer' }); } };
      setTimeout(() => fin({ status: 0, err: 'timed out' }), 45000);
      try { chrome.runtime.sendMessage({ type: 'swc-cloud', repo: c.repo, token: c.token, method, path, body }, r => { void (chrome.runtime && chrome.runtime.lastError); fin(r); }); } catch (e) { fin({ status: 0, err: String(e.message || e) }); }
    });
  }
  function cloudErr(r, what) {
    const s = r.status;
    if (s === 401) return 'GitHub says the key is wrong or has expired. Make a new one and connect again.';
    if (s === 403) return 'GitHub refused. Check that the key has "Contents: Read and write" for this repo.';
    if (s === 404) return "GitHub can't find that repo with this key. Check the name and that the key covers it.";
    if (s === 0) return `Couldn't reach GitHub (${r.err || 'offline'}).`;
    return `GitHub error ${s} while ${what}.`;
  }
  function sharedCfg() { const o = {}; for (const k2 of Object.keys(cfg).sort()) if (!SYNC_SKIP.has(k2) && k2 !== 'phoneHook') o[k2] = cfg[k2]; return o; }
  function cloudPayload() {
    const mine = l => (l || []).filter(x => !x._d);
    const { items, equipped, eqKnown, eqT, t, unknownQty } = bank;
    return { app: 'scapewatch-coach', cloud: 1, ver: chrome.runtime.getManifest().version, swDev: devId, name: cloud.name, t: Date.now(),
      swOwn: ownCounts(), swLog: mine(log), swTrack: { tasks: mine(track.tasks), walks: mine(track.walks) }, swOffers: { list: mine(offers.list).slice(-1200) }, swTips: mine(tipLog),
      swCol: col, swColOff: colOff, swColCounts: colCounts, swColRolls: colRolls, swColSrc: colSrc, swQuests: questsDone, swOwned: owned,
      swBank: { items, equipped, eqKnown, eqT, t, unknownQty }, cfgT: syncCfgT, cfg: sharedCfg() };
  }
  function applyPeer(d) {
    if (!d || d.app !== 'scapewatch-coach' || !d.cloud || !DEV_RE.test(d.swDev || '') || d.swDev === devId) return [];
    applyingSync = true;
    try {
      const rep2 = mergeBackup(d);
      if (d.cfg && typeof d.cfg === 'object' && d.cfgT > syncCfgT) {
        for (const [k2, v] of Object.entries(d.cfg)) if (k2 in DEFAULTS && !SYNC_SKIP.has(k2) && k2 !== 'phoneHook') cfg[k2] = v;
        syncCfgT = d.cfgT; cfgSig = JSON.stringify(sharedCfg()); set({ swCoach: cfg, swSyncCfgT: syncCfgT }); rep2.push('settings');
      }
      cloud.devs[d.swDev] = { name: String(d.name || 'Device').slice(0, 40), t: d.t || 0, ver: String(d.ver || '').slice(0, 20) };
      return rep2;
    } finally { applyingSync = false; }
  }
  async function cloudSync(force) {
    if (!cloudOn() || cst.busy || !DATA || !sess) return;
    cst.busy = true; if (force) render(true);
    try {
      const L = await cloudCall('GET', 'devices');
      let files = [];
      if (L.status === 200 && Array.isArray(L.json)) files = L.json.filter(f => f && /\.json$/.test(f.name));
      else if (L.status !== 404) throw new Error(cloudErr(L, 'reading'));
      if (!cloud.joined && files.some(f => f.name !== devId + '.json')) syncCfgT = 0;   // joining: the other device's settings win
      let news = [];
      for (const f of files) {
        const id = f.name.replace(/\.json$/, ''); if (id === devId || cloud.seen[id] === f.sha || !DEV_RE.test(id)) continue;
        const r = await cloudCall('GET', 'devices/' + f.name);
        if (r.status !== 200) throw new Error(cloudErr(r, 'reading'));
        if (!r.json || r.json.swDev !== id) continue;   // not a Coach file, or one that isn't what its name says
        news = news.concat(applyPeer(r.json)); cloud.seen[id] = f.sha; saveCloud();
      }
      cloud.lastPull = Date.now();
      if (news.length) { cst.got = news.join(', '); lastQueueSig = ''; }
      const me = files.find(f => f.name === devId + '.json');
      const p = cloudPayload(), sig = hashStr(JSON.stringify({ ...p, t: 0 }));
      const due = force || cst.dirty || !me || Date.now() - cloud.lastPush > (MOBILE ? 4 : 20) * 60e3;
      if (due && (sig !== cloud.sig || !me)) {
        cst.dirty = false;
        const put = sha => cloudCall('PUT', 'devices/' + devId + '.json', { message: `${cloud.name || 'device'} ${new Date().toISOString().slice(0, 16)}`, content: b64(JSON.stringify(p)), ...(sha ? { sha } : {}) });
        let w = await put(me && me.sha);
        if (w.status === 409 || w.status === 422) {   // someone wrote to the repo in between: read our file's id again and retry once
          const L2 = await cloudCall('GET', 'devices'); const m2 = Array.isArray(L2.json) && L2.json.find(f => f.name === devId + '.json');
          w = await put(m2 && m2.sha);
        }
        if (w.status !== 200 && w.status !== 201) { cst.dirty = true; throw new Error(cloudErr(w, 'saving')); }
        cloud.sig = sig; cloud.lastPush = Date.now();
      }
      cloud.joined = true; cst.ok = true; cst.err = ''; cst.next = Date.now() + (MOBILE ? 2 : 5) * 60e3; saveCloud();
    } catch (e) { cst.ok = false; cst.err = String(e.message || e); cst.next = Date.now() + 10 * 60e3; }
    cst.busy = false;
    if (lastQueueSig === '') { try { tick(); } catch (e) { /* ignore */ } }
    if (force || ['log', 'tips'].includes(cfg.tab)) render();
  }
  async function cloudConnect() {
    const f = cst.form, repo = String(f.repo ?? cloud.repo).trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''), token = String(f.token || cloud.token || '').trim();
    if (!REPO_RE.test(repo)) { flash('Type the repo as yourname/reponame.'); return; }
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) { flash("That doesn't look like a GitHub key (it starts with github_pat_)."); return; }
    flash('Checking with GitHub…');
    const r = await cloudCall('GET', '', null, { repo, token });
    if (r.status !== 200 || !r.json) { cst.err = cloudErr(r, 'checking'); cst.ok = false; render(true); return; }
    if (r.json.private !== true) { cst.err = 'That repo is public. Use a private one, so your data stays yours.'; cst.ok = false; render(true); return; }
    const same = cloud.repo === repo;
    cloud = { ...cloud, repo, token, name: String(f.name || cloud.name || (MOBILE ? 'Phone' : 'Computer')).slice(0, 40), ...(same ? {} : { joined: false, seen: {}, sig: '', devs: {}, lastPull: 0, lastPush: 0 }) };
    cst.form = {}; cst.err = ''; saveCloud();
    await cloudSync(true);
    flash(cst.ok ? 'Connected. This device now shares what it learns.' : cst.err);
  }
  const ago = t => (!t ? 'never' : Date.now() - t < 90e3 ? 'just now' : dur((Date.now() - t) / 1000) + ' ago');
  function cloudHtml() {
    const inp = (id, ph, v, type) => `<input class="cin" id="${id}" type="${type || 'text'}" autocomplete="off" spellcheck="false" placeholder="${ph}" value="${esc(v)}">`;
    const err = cst.err ? `<div class="status todo" style="font-weight:500">${esc(cst.err)}</div>` : '';
    if (!cloudOn()) return `<div class="sec">Share between your devices</div>
      <div class="m">Each device saves what it learns to a private GitHub repo of yours and reads what the others saved. Do this once per device, starting with the computer that has your best settings.</div>${err}
      <div class="m" style="margin-top:8px"><b>1.</b> <a class="lnk" target="_blank" rel="noopener noreferrer" href="https://github.com/new?name=scapewatch-coach-data&visibility=private">Make the repo</a> and set it to Private (first device only).</div>
      <div class="m"><b>2.</b> <a class="lnk" target="_blank" rel="noopener noreferrer" href="https://github.com/settings/personal-access-tokens/new?name=Scapewatch%20Coach&contents=write">Make a key</a>. Choose "Only select repositories", pick that repo, and give it Contents: Read and write.</div>
      <div class="m"><b>3.</b> Paste both here.</div>
      ${inp('clRepo', 'yourname/scapewatch-coach-data', cst.form.repo ?? '')}${inp('clTok', 'key (github_pat_…)', cst.form.token ?? '', 'password')}${inp('clName', MOBILE ? 'Phone' : 'name for this device, e.g. Home PC', cst.form.name ?? '')}
      <div style="margin-top:6px"><button class="btn" id="clGo">Connect</button></div>`;
    const devs = Object.entries(cloud.devs).sort((a, b) => b[1].t - a[1].t);
    return `<div class="sec">Share between your devices</div>${err}
      <div class="m">${cst.busy ? 'Syncing…' : cst.ok === false ? 'Not syncing right now. It tries again by itself.' : 'On.'} Saved ${ago(cloud.lastPush)}, checked the others ${ago(cloud.lastPull)}.${cst.got ? ` Last new data: ${esc(cst.got)}.` : ''}</div>
      <table>${`<tr><td><b>${esc(cloud.name)}</b> (this device)</td><td>${ago(cloud.lastPush)}</td></tr>` + devs.map(([, d]) => `<tr><td>${esc(d.name)}</td><td>${ago(d.t)}</td></tr>`).join('')}</table>
      ${devs.length ? '' : '<div class="m">No other device yet. Connect the next one with the same repo and a key.</div>'}
      <div style="display:flex;gap:6px;margin-top:6px"><button class="btn" id="clNow">Sync now</button><button class="btn" id="clOff">Disconnect this device</button></div>
      <div class="m" style="margin-top:4px">Repo: ${esc(cloud.repo)}. The key is stored only in this browser${MOBILE ? ", in the game page's storage" : ''}.</div>`;
  }

  // ---------- 2.1: items you've ever owned (read from the bank and worn gear) ----------
  let owned = {}, colOff = {}, tipLog = [];
  const colOn = key => { col[key] = Math.max(Date.now(), (colOff[key] || 0) + 1); };
  const colDrop = key => { delete col[key]; colOff[key] = Date.now(); };
  function mergeCol(rc, ro) {   // newest say-so wins, so un-ticking on one device sticks on the others
    let n = 0;
    for (const [k2, v] of Object.entries(rc || {})) { const on = Number(v) || 1; if (v && on > (colOff[k2] || 0)) { if (!col[k2]) n++; if (!(col[k2] >= on)) col[k2] = on; } }
    for (const [k2, v] of Object.entries(ro || {})) { if (v >= (col[k2] || 0)) delete col[k2]; if (!(colOff[k2] >= v)) colOff[k2] = v; }
    return n;
  }
  function isCommon(id) {
    if (!DATA.common) { const s = DATA.common = new Set(); for (const a of Object.values(DATA.act)) for (const x of a.list) { [x.id, x.out, x.input, ...(x.mats || []).map(m => m.id)].forEach(i => i && s.add(i)); } }
    return DATA.common.has(id) || !!DATA.food[id] || /_potion|_arrow$|_missile$|^gold$|^bloodcoins$|^treasure_|^raw_/.test(id);
  }
  function noteOwned() {
    let n = 0; const now = Math.floor(Date.now() / 1000);
    for (const id of [...Object.keys(bank.items || {}), ...Object.values(bank.equipped || {})]) if (id && !owned[id] && !isCommon(id)) { owned[id] = now; n++; }
    if (n) { set({ swOwned: owned }); cst.dirty = true; }
    return n;
  }
  function tickFromOwned() {   // owning a monster's unique drop checks it off, unless you or the game's log said no
    const names = [];
    for (const m of Object.values(DATA.mob)) for (const d of m.drops || []) if (owned[d.id] && !col[d.key] && !colOff[d.key]) { colOn(d.key); names.push(d.name); }
    if (names.length) { store.saveCol(); lastQueueSig = ''; flash(`Bank: checked off ${names.length === 1 ? names[0] : names.length + ' drops you own'}`); }
  }
