import re,subprocess,json,shutil,os
B='/home/claude/coach/'
base=open(B+'base.txt').read().strip()
shutil.copy(B+'home/content.js',B+'src/content.js')
subprocess.run(['git','merge-file',B+'src/content.js',base+'/content.js',B+'p/content.js'],cwd=B)
s=open(B+'src/content.js').read()
def conf(s):
    out=[];i=0
    for m in re.finditer(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',s,re.S):
        out.append(s[i:m.start()]);i=m.end();a,b=m.group(1),m.group(2)
        if 'phoneTopic' in a: r=a.replace("luckyTiers: 3, tierFocus","luckyTiers: 3, luckyMinTier: 4, tierFocus")
        elif a.lstrip().startswith('.why{'): r=a+b
        elif 'whyChip' in a: r=b.replace("pkChip) html +=","pkChip || whyChip) html +=").replace("${rrChip}${boxes}","${rrChip}${whyChip}${boxes}")
        elif 'questFocus' in a: r="      cfg.questFocus || '', cfg.questFocusBoost,\n"+b
        else: raise SystemExit('unknown conflict '+a[:80])
        out.append(r)
    return ''.join(out)+s[i:]
s=conf(s); assert '<<<<<<<' not in s
def rep(a,b,n=1):
    global s
    c=s.count(a); assert c==n,(c,a[:110]); s=s.replace(a,b)
# --- parts
rep("  const cloneJ = x => JSON.parse(JSON.stringify(x || {}));\n",open(B+'cloud.part.js').read()+"  const cloneJ = x => JSON.parse(JSON.stringify(x || {}));\n")
rep("  // ---------- quests (data from the game's quest list, bundled) ----------\n",open(B+'tips.part.js').read()+"\n  // ---------- quests (data from the game's quest list, bundled) ----------\n")
# --- settings sync
rep("'scrollHeld', 'syncOn']);","'scrollHeld', 'syncOn', 'hudMode', 'size', 'secPerHp', 'lvSeen', 'unlocked', 'dropsTier', 'dropsMob', 'dropsMissing', 'bankQ']);\n  let cfgSig = null;   // 2.1: only a change to a shared setting makes this device's settings the newest")
rep("""    if (applyingSync || !devId || cfg.syncOn === false) return;
    if (why === 'cfg') { syncCfgT = Date.now(); set({ swSyncCfgT: syncCfgT }); }
""","""    if (applyingSync || !devId) return;
    if (why === 'cfg') { const sg = JSON.stringify(sharedCfg()); if (sg === cfgSig) return; cfgSig = sg; syncCfgT = Date.now(); set({ swSyncCfgT: syncCfgT }); }
    cst.dirty = true;
    if (cloudOn() || cfg.syncOn === false) return;   // the cloud repo replaces Chrome sync once it's connected
""")
rep("    if (cfg.syncOn === false) return;\n    try {\n      chrome.storage.sync.get","    if (cfg.syncOn === false || cloudOn()) return;\n    try {\n      chrome.storage.sync.get")
rep("if (!col[k2]) { col[k2] = 1; addC++; }","if (!col[k2] && !colOff[k2]) { colOn(k2); addC++; }")
# --- merge
rep("for (const p of Object.values(peers)) { addTree(mobs, p.mobs, -1); addTree(fd, p.food, -1); }","const rt = cloneJ({ endBank: (track.route || {}).endBank || {}, procBank: (track.route || {}).procBank || {} });\n    for (const p of Object.values(peers)) { addTree(mobs, p.mobs, -1); addTree(fd, p.food, -1); addTree(rt, p.route, -1); }")
rep("return { mobs, food: fd };","return { mobs, food: fd, route: rt };")
rep("const seen = new Set(mine.map(key)), out = mine.slice(); let added = 0;","const seen = new Set(mine.map(key)), out = mine.slice(); let added = 0;   // from = the device these came from (2.1), so they aren't sent on as our own")
rep("function mergeList(mine, theirs, key, cap, newestFirst) {","function mergeList(mine, theirs, key, cap, newestFirst, from) {")
rep("seen.add(k2); out.push(x); added++;","seen.add(k2); out.push(from && !x._d ? { ...x, _d: from } : x); added++;")
rep("e => String(e.start), 60, true)","e => String(e.start), 60, true, from)")
rep("x => x.t + '|' + x.s + '|' + x.n, 600, true)","x => x.t + '|' + x.s + '|' + x.n, 600, true, from)")
rep("x => x.t + '|' + x.raw, 200, true)","x => x.t + '|' + x.raw, 200, true, from)")
rep("x.w + '|' + x.n, 3000, false)","x.w + '|' + x.n, 3000, false, from)")
rep("addTree(mobStats, old.mobs, -1); addTree(food, old.food, -1);\n","track.route = track.route || { endBank: { y: 0, n: 0 }, procBank: { y: 0, n: 0 }, log: [] };\n    addTree(mobStats, old.mobs, -1); addTree(food, old.food, -1); addTree(track.route, old.route, -1);\n")
rep("addTree(food, theirs.food, 1);\n","addTree(food, theirs.food, 1); addTree(track.route, theirs.route, 1);\n")
rep("food: cloneJ(theirs.food), t: Date.now()","food: cloneJ(theirs.food), route: cloneJ(theirs.route), t: Date.now()")
s,n=re.subn(r"    if \(tr\.route && track\.route\) \{.*?track\.route = tr\.route;\n","    const TL = mergeList(tipLog, d.swTips, x => x.t + '|' + x.k, 400, true, from); tipLog = TL.list; set({ swTips: tipLog });\n    let no = 0; for (const [k2, v] of Object.entries(d.swOwned || {})) { if (!owned[k2]) no++; if (!(owned[k2] <= v)) owned[k2] = v; } if (no) { rep2.push(`${no} unlocked items`); set({ swOwned: owned }); }\n",s); assert n==1
rep("let nc = 0; for (const [k2, v] of Object.entries(d.swCol || {})) if (v && !col[k2]) { col[k2] = v; nc++; } if (nc)","const nc = mergeCol(d.swCol, d.swColOff); if (nc)")
rep("if (d.swBank && (d.swBank.t || 0) > (bank.t || 0)) { bank = d.swBank;","if (d.swBank && (d.swBank.t || 0) > (bank.t || 0)) { bank = { ...d.swBank, start: bank.start || null };")
# --- collection writes keep times
rep("if (on) col[x.key] = 1; else delete col[x.key]; }","if (on) colOn(x.key); else colDrop(x.key); }")
rep("if (want) col[d.key] = 1; else delete col[d.key]; }","if (want) colOn(d.key); else colDrop(d.key); }")
rep("if (c.on && !col[d.key]) { col[d.key] = 1; changed++; }","if (c.on && !col[d.key]) { colOn(d.key); changed++; }")
rep("else if (!c.on && col[d.key]) { delete col[d.key]; changed++; }","else if (!c.on && col[d.key]) { colDrop(d.key); changed++; }")
rep("mb.allDrops.forEach(d => delete col[d.key]);","mb.allDrops.forEach(d => { if (col[d.key]) colDrop(d.key); });")
rep("if (d) { col[d.key] = 1; if (d.unique) items++; }","if (d) { colOn(d.key); if (d.unique) items++; }")
rep("else { if (col[kk]) delete col[kk]; else col[kk] = 1; store.saveCol(); }","else { if (col[kk]) colDrop(kk); else colOn(kk); store.saveCol(); }")
rep("if (confirmClear) { col = {}; store.saveCol();","if (confirmClear) { Object.keys(col).forEach(colDrop); store.saveCol();")
rep("swColRolls: colRolls, swColSrc: colSrc }); queueSync('col');","swColRolls: colRolls, swColSrc: colSrc, swColOff: colOff }); queueSync('col');")
# --- backup / restore
rep("swBank: bank, swTrack: track, swOffers: offers };\n      const a =","swBank: bank, swTrack: track, swOffers: offers, swColOff: colOff, swOwned: owned, swTips: tipLog };\n      const a =")
rep("peers = d.swPeers || {}; set({ swPeers: peers });","peers = d.swPeers || {}; if (d.swDev && d.swDev !== devId && d.swOwn) peers[d.swDev] = d.swOwn; delete peers[devId]; colOff = d.swColOff || {}; owned = d.swOwned || owned; tipLog = d.swTips || [];\n            if (d.swDev && d.swDev !== devId) { const tg = l => (l || []).map(x => (x._d ? x : { ...x, _d: d.swDev })); log = tg(log); track.tasks = tg(track.tasks); track.walks = tg(track.walks); offers.list = tg(offers.list); tipLog = tg(tipLog); }   // still that device's results, so they aren't shared twice\n            cloud.seen = {}; saveCloud(); set({ swPeers: peers, swOwned: owned, swTips: tipLog });")
# --- reading
rep("    try { readBank(); readEquipped(); } catch (e) { /* ignore */ }\n","    try { readBank(); readEquipped(); } catch (e) { /* ignore */ }\n    try { noteOwned(); tickFromOwned(); } catch (e) { /* ignore */ }\n")
rep("const [mobs, nodes, items, ...acts] = await Promise.all([get('mobs.json'), get('nodes.json'), get('items.json'),","const [mobs, nodes, items, raidsJ, ...acts] = await Promise.all([get('mobs.json'), get('nodes.json'), get('items.json'), get('raids.json'),")
rep("      lucky: o.classList.contains('lucky') ||","      tool: Object.keys(TOOLS).find(t => TOOLS[t].re.test(all)) || null,\n      lucky: o.classList.contains('lucky') ||")
# lucky kills: the game gives 2x Slay XP and 2x combat XP for the trained skill (about a third of a kill's combat XP)
rep("      slay = p.qty * r.slayPerKill;\n","      slay = p.qty * r.slayPerKill;\n      if (o.lucky) { slay *= 2; xp *= 1.35; }   // 2.1: 2x Slay XP, 2x XP in the combat skill you train (about a third of the kill's combat XP)\n")
# --- learning
rep("pu: null, xu: null, xm: 0, sc: 0 };","pu: null, xu: null, xm: 0, sc: 0, cp: recKeys.has(optKey(cur)) ? recKeys.get(optKey(cur)) : null };")
rep("xm: r.xm, lk: r.lk, sc: r.sc });","xm: r.xm, lk: r.lk, sc: r.sc, ...(r.cp === 1 || r.cp === 0 ? { cp: r.cp } : {}) });")
rep("    store.saveTrack(); computeCalib();\n  }\n","    store.saveTrack(); computeCalib(); cst.dirty = true;\n  }\n")
rep("const extra = r.gain * (r.hrs || 0),","const extra = r.gain * (r.hrs || 0) * rerollTrust().f,")
rep("    try { checkFix(); } catch (e) { /* ignore */ }\n","    try { noteRecs(); trackResults(q); } catch (e) { /* ignore */ }\n    try { checkFix(); } catch (e) { /* ignore */ }\n")
# --- panel
rep('<button data-t="plan">Plan</button>','<button data-t="plan">Plan</button><button data-t="tips">Tips</button>')
rep("let html = !sess ? planHtml() : ","let html = !sess ? planHtml() : cfg.tab === 'tips' && DATA ? tipsHtml() : ")
rep("['history', 'History']].map","['history', 'History'], ['sync', 'Sync']].map")
rep("(t === 'model' ? modelHtml() :","(t === 'sync' ? cloudHtml() : t === 'model' ? modelHtml() :")
rep("    .ql{all:unset;","    .tip{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--sep)}.sec+.tip{border-top:0}.tip>img{width:26px;height:26px;flex:0 0 auto;image-rendering:pixelated}.tip>div{min-width:0;flex:1}\n    .cin{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:7px 9px;border-radius:8px;border:1px solid var(--sep);background:var(--fill);color:var(--l1);font:13px var(--font)}.lnk{color:#5eb0ff}\n    .ql{all:unset;")
rep("    if (e.target.closest('#syncNow'))","""    if (e.target.closest('#goSync')) { cfg.tab = 'log'; cfg.statsTab = 'sync'; store.save(); render(true); return; }
    if (e.target.closest('#clGo')) { cloudConnect(); return; }
    if (e.target.closest('#clNow')) { cst.next = 0; cloudSync(true); return; }
    if (e.target.closest('#clOff')) { cloud = { repo: '', token: '', name: cloud.name, joined: false, seen: {}, sig: '', devs: {}, lastPull: 0, lastPush: 0 }; cst.err = ''; cst.ok = null; saveCloud(); flash('Disconnected. What this device already learned stays here.'); render(true); return; }
    if (e.target.closest('#syncNow'))""")
rep("  $('body').addEventListener('input', e => { if","  $('body').addEventListener('input', e => { const cf = { clRepo: 'repo', clTok: 'token', clName: 'name' }[e.target.id]; if (cf) { cst.form[cf] = e.target.value; return; } if")
rep("""      <div class="m">${cfg.syncOn === false ? 'Off.' :""","""      <div class="m">${cloudOn() ? 'Not needed: your devices share through the cloud (Stats › Sync).' : cfg.syncOn === false ? 'Off.' :""")
# --- startup
rep("    computeCalib();\n    if (fixBankRead)","    owned = (await store.load('swOwned')) || {}; colOff = (await store.load('swColOff')) || {}; tipLog = (await store.load('swTips')) || [];\n    cloud = { ...cloud, ...((await store.load('swCloud')) || {}) }; cfgSig = JSON.stringify(sharedCfg());\n    computeCalib();\n    if (fixBankRead)")
rep("    setInterval(tick, 4000);\n","""    setInterval(tick, 4000);
    // 2.1: cloud. Reads the other devices soon after opening, then checks once a minute whether a sync is due.
    setTimeout(() => cloudSync(), 6000);
    setInterval(() => { if (cloudOn() && (Date.now() > cst.next || (cst.dirty && cst.ok !== false && Date.now() - cloud.lastPush > (MOBILE ? 60e3 : 5 * 60e3)))) cloudSync(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (MOBILE && document.hidden) cloudSync(); });
""")
open(B+'src/content.js','w').write(s)
# raids into DATA
print(re.findall(r"\n    return \{[^\n]*itemName[^\n]*",s))
p=open(B+'p/planner.js').read().rstrip()+'\n'; open(B+'src/planner.js','w').write(p)
open(B+'src/questdata.js','w').write(open(B+'p/questdata.js').read().rstrip()+'\n')
s=s.rstrip()
assert s.endswith("})();\n\n\n})();"),repr(s[-60:]); s=s[:-len("\n\n\n})();")]+"\n"
rep("    return { act, mob, itemName, prettify, gear, food: foodInfo, recipe, xpTable };","""    const raids = Object.values((raidsJ && raidsJ.raids) || {}).filter(r => r && r.dropTable && (r.dropTable.rare || []).length)
      .map(r => ({ id: r.id, name: r.name, tier: r.tier, req: r.slayLevelRequired || 1, rare: r.dropTable.rare.map(d => ({ id: d.itemId, name: itemName[d.itemId] || prettify(d.itemId), p: 1 / (d.oneInChance || 100) })) }));
    return { act, mob, raids, itemName, prettify, gear, food: foodInfo, recipe, xpTable };""")
open(B+'src/content.js','w').write(s)

# --- 2.1.1
rep("        return al ? [al] : sl;\n      });","""        if (al) return [al];
        // 2.1.1: a task worth nothing (a monster 10+ levels under you, no food, combat off) could win a row just because it's
        // short: less time in the queue, so a higher average. Leave those out whenever the row has something worth doing.
        const keepQ = x => (x.qk ? !x.qFuture && !x.qOff : x.quest);
        const worth = sl.filter(x => !x.low || keepQ(x));
        return dropPoor(worth.length && worth.some(x => !x.low) ? worth : sl, slots, travel, sim.food, keepQ);
      });""")
# --- 2.1.2
rep("if (st && st.kills >= 5 && f) return foodOnly(f) / st.kills;","if (st && st.kills >= 20 && f) return foodOnly(f) / st.kills;")
rep("      const planSlots = mkPlanSlots();\n      const sim = buildSim(q, slots, skills, travel);\n","      const sim = buildSim(q, slots, skills, travel);\n      const planSlots = mkPlanSlots();\n")
rep("  // Match each plan step to the live queue. Identical","  // 2.1.2: the plan maximises XP per hour over the whole queue, so a short, poor task could beat a long, good one in the\n"
"  // same row whenever the good one looked about average. If another option in the row pays clearly more per hour (walk\n"
"  // there and back included) AND clearly more in total, the poor one is out. Quest steps and lucky tasks are never dropped,\n"
"  // and Bard/Discover, tasks short on materials or fights without enough food never push another option out.\n"
"  function dropPoor(sl, slots, travel, foodNow, keepQ) {\n"
"    sl.forEach(x => { x.poorTo = null; });\n"
"    if (sl.length < 2) return sl;\n"
"    const near = x => { let m = Infinity; for (const s2 of slots) if (s2[0].rowSig !== sl[0].rowSig) for (const y of s2) m = Math.min(m, P.leg(travel, y.node, x)); return Number.isFinite(m) ? 2 * m : 0; };\n"
"    const val = x => x.wxp, rate = x => x.wxp / Math.max(1, x.secs + x.bankSecs + near(x));\n"
"    const strong = sl.filter(y => !y.low && !y.matShort && y.skill !== 'bard' && y.skill !== 'discover' && !(y.foodUse && foodNow !== null && foodNow !== undefined && y.foodUse > foodNow));\n"
"    const out = sl.filter(x => { if (x.lucky || keepQ(x)) return true; const y = strong.find(z => z !== x && rate(z) >= 1.5 * rate(x) && val(z) >= 2 * val(x)); if (y) x.poorTo = y; return !y; });\n"
"    return out.length ? out : sl;\n"
"  }\n\n  // Match each plan step to the live queue. Identical")
rep("      const g = dash.queue[`${p.verb}|${p.what.toLowerCase()}|${p.qty}`], gf = gameF[p.verb];\n","      const known = p.verb === 'kill' && Object.values(mobStats).filter(s2 => s2 && s2.kills >= 10 && s2.secs > 0).length >= 3;   // 2.1.2: your own fight times beat the game's estimate, which runs well over what you really need\n      const g = known ? null : dash.queue[`${p.verb}|${p.what.toLowerCase()}|${p.qty}`], gf = known ? null : gameF[p.verb];\n")
rep("      const lowX = others.find(x => x.low);\n      return lowX","      const poor = others.find(x => x.poorTo);\n      if (poor) return { tag: 'more XP', text: `${nm(o)} pays clearly more than ${nm(poor)}, per hour and in total.` };\n      const lowX = others.find(x => x.low);\n      return lowX")

rep("    return { mb, secPerKill: mb.life * cfg.secPerHp, xpPerKill:","""    // 2.1.1: same for time: how long your measured monsters really took per HP, on any device
    const ts = Object.entries(mobStats).filter(([n2, s2]) => s2 && s2.kills >= 10 && s2.secs > 0 && DATA.mob[n2] && DATA.mob[n2].life > 0).map(([n2, s2]) => s2.secs / s2.kills / DATA.mob[n2].life).sort((x, y) => x - y);
    const sph = ts.length >= 3 ? ts[ts.length >> 1] : cfg.secPerHp;
    return { mb, secPerKill: mb.life * sph, xpPerKill:""")
open(B+'src/content.js','w').write(s)

# --- 2.1.2 scrolls
rep("\n  // ---------- quests (data from the game's quest list, bundled) ----------\n","\n"+open(B+'scroll.part.js').read()+"\n  // ---------- quests (data from the game's quest list, bundled) ----------\n")
rep("procBank: (track.route || {}).procBank || {} });","procBank: (track.route || {}).procBank || {}, sc: (track.route || {}).sc || {} });")
rep("h += '<div class=\"sec\">Drops worth chasing</div>'","h += scrollsHtml();\n    h += '<div class=\"sec\">Drops worth chasing</div>'")
rep("    try { noteRecs(); trackResults(q); } catch (e) { /* ignore */ }\n","    try { noteRecs(); trackResults(q); } catch (e) { /* ignore */ }\n    try { trackScrolls(q); } catch (e) { /* ignore */ }\n")
rep("...(r.cp === 1 || r.cp === 0 ? { cp: r.cp } : {}) });","...(r.cp === 1 || r.cp === 0 ? { cp: r.cp } : {}), ...(r.sg !== undefined ? { sg: r.sg } : {}), ...(r.ss !== undefined ? { ss: r.ss, sf: r.sf || 0 } : {}) });")
rep("      gameNote, scrollStop, qk:","      scT: p.tier || 0, scN: skill === 'bard' ? p.qty * bardRate(p.tier || 0) * (o.lucky ? 2 : 1) : skill === 'discover' ? p.qty * stepRate() : 0,\n      gameNote, scrollStop, qk:")
rep("hasScroll, scrollCount, questPtr, discoverNeedsScroll:","hasScroll, scrollCount, scr: scPlan(q.current), questPtr, discoverNeedsScroll:")
rep("cfg.combat !== false, scrollCount, cfg.invSlots,","cfg.combat !== false, scrollCount, scrolls ? JSON.stringify(scrolls.held) : '', cfg.invSlots,")

# --- 2.2 updates
rep("\n  // ---------- 2.1: items you've ever owned (read","\n"+open(B+'upd.part.js').read()+"  // ---------- 2.1: items you've ever owned (read")
rep("t === 'sync' ? cloudHtml() :","t === 'sync' ? cloudHtml() + updatesHtml() :")
rep("    if (e.target.closest('#clNow'))","    if (e.target.closest('#upNow')) { askUpdates(true); return; }\n    if (e.target.closest('#clNow'))")
rep("      if (msg.type === 'swc-reset')","      if (msg.type === 'swc-newver') { upNew = String(msg.v); flash('Coach ' + upNew + ' is ready. Refresh the game (F5) to use it.'); return; }\n      if (msg.type === 'swc-reset')")
rep("    try { chrome.runtime.sendMessage({ type: 'swc-checkupdate' }); }","    try { chrome.runtime.sendMessage({ type: 'swc-alive', v: chrome.runtime.getManifest().version }); } catch (e) { /* ignore */ }\n    askUpdates(); setInterval(askUpdates2, 30 * 60e3);\n    try { chrome.runtime.sendMessage({ type: 'swc-checkupdate' }); }")
rep("  function updatesHtml() {","  function askUpdates2() { if (PHONE) return; try { chrome.runtime.sendMessage({ type: 'swc-upstate', check: 1 }, r => { void (chrome.runtime && chrome.runtime.lastError); up = r || up; }); } catch (e) { /* ignore */ } }\n  function updatesHtml() {")
rep("Bard scroll already waiting — Discover first or reroll","Your scrolls are nearly full: Discover first or reroll")
open(B+'src/content.js','w').write(s)
q=open(B+'src/planner.js').read()
def rq(a,b):
    global q
    assert q.count(a)==1,(q.count(a),a[:90]); q=q.replace(a,b)
rq("      const bards = order.some(v => flat[v].skill === 'bard');\n","""      const bards = order.some(v => flat[v].skill === 'bard');
      // 2.1.2: scrolls by tier. Bard is worth as much as the share of its scrolls you still have room for; Discover as much
      // as the share of its steps you have scrolls for. Walked in run order, so doing one makes room or work for the other.
      const S = cfg.scr ? { held: Object.assign({}, cfg.scr.held), left: Object.assign({}, cfg.scr.left) } : null;
      const useScr = (skill, tier, n) => {
        const top = Math.min(10, tier + 1); if (!(n > 0)) return 1;
        if (skill === 'bard') {
          const each = n / (top + 1); let ok = 0;
          for (let t = 0; t <= top; t++) { const a = Math.max(0, Math.min(each, cfg.scr.cap - (S.held[t] || 0))); S.held[t] = (S.held[t] || 0) + a; S.left[t] = (S.left[t] || 0) + a * Math.ceil((t + 1) / 2); ok += a; }
          return ok / n;
        }
        let av = 0; for (let t = 0; t <= top; t++) av += S.left[t] || 0;
        const use = Math.min(av, n), f = av > 0 ? use / av : 0;
        for (let t = 0; t <= top; t++) if (S.left[t]) { S.left[t] *= 1 - f; S.held[t] *= 1 - f; }
        return use / n;
      };
      if (S && cfg.scr.cur) useScr(cfg.scr.cur.skill, cfg.scr.cur.scT, cfg.scr.cur.scN);
""")
rq("        if (o.skill === 'bard') { if (held","""        let sf = 1;
        if (S && (o.skill === 'bard' || (o.skill === 'discover' && cfg.discoverNeedsScroll))) { sf = useScr(o.skill, o.scT || 0, o.scN || 0); if (sf < 0.15) bad.add(v); if (sf < 0.6) shortFix++; }
        else if (S && o.skill === 'discover') useScr('discover', o.scT || 0, o.scN || 0);
        else if (o.skill === 'bard') { if (held""")
rq("if (!bad.has(v)) wx += (wxU !== null ? wxU : valOf(o)) *","if (!bad.has(v)) wx += (wxU !== null ? wxU : valOf(o)) * sf *")
# a Bard or Discover that would be wasted goes last, not first
rq("      const tot = work + cost;\n","      const tot = work + cost; let late = 0; if (S) order.forEach((v, i) => { if (bad.has(v)) late += 0.01 * (order.length - 1 - i) / order.length; });\n")
rq("score: wx / tot * 3600 + lump, xph","score: wx / tot * 3600 * (1 - Math.min(0.05, late)) + lump, xph")
open(B+'src/planner.js','w').write(q)
