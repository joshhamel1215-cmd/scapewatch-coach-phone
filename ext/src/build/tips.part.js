  // ---------- 2.1: Tips — daily tools, drops worth chasing, what paid off ----------
  const TOOLS = { stamp: { id: 'lucky_stamp', name: 'Lucky Stamp', re: /Made lucky by the Lucky Stamp/ }, seal: { id: 'bounty_seal', name: 'Bounty Seal', re: /Doubled by the Bounty Seal/ }, writ: { id: 'masters_writ', name: "Master's Writ", re: /Written with the Master's Writ/ } };
  const hasTools = () => Object.keys(TOOLS).filter(t => owned[TOOLS[t].id]);
  function toolsOn(rowEl) {   // the game shows a small stack of tool icons on every row where a tool can still be used today
    const r = rowEl && (rowEl.closest('.uq-row') || rowEl); if (!r) return [];
    return [...r.querySelectorAll('.uq-tools .uq-tools-img')].map(im => Object.keys(TOOLS).find(t => (im.getAttribute('src') || '').includes(TOOLS[t].id))).filter(Boolean);
  }
  const resetTxt = () => { const n = new Date(); return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  function writPick(rate) {   // best skilling task you could write: real tasks the game has offered, at the biggest size seen
    const by = {};
    for (const x of offers.list.slice(-2000)) { if (x.v === 'kill' || x.v === 'bard' || x.v === 'discover') continue; const kk = x.v + '|' + x.w; if (!by[kk] || x.n > by[kk].n) by[kk] = x; }
    let best = null;
    for (const x of Object.values(by)) {
      const a = DATA.act[x.v] && DATA.act[x.v].list.find(y => y.n === normAct(x.w)), lvl = lastSkills && lastSkills[x.v] && lastSkills[x.v].lvl;
      if (!a || !lvl || (a.req || 1) > lvl) continue;
      const o = offerToOption({ ...x, lk: 0 }, lastTravel); if (!o || o.low) continue;
      if (o.matIn && bank.t && (bank.items[o.matIn.id] || 0) < o.matIn.need) continue;
      const v = o.wxp - rate * (o.secs + o.bankSecs) / 3600;
      if (!best || v > best.v) best = { v, o, x };
    }
    return best;
  }
  function toolTips() {
    const have = hasTools(); if (!have.length || !lastPlan || !lastLive || !lastTravel || !lastSkills) return { have, ready: [], tips: [] };
    const ord = lastPlan.chosen.order, rate = lastPlan.chosen.xph || 0;
    const rows = ord.map((o, i) => ({ o, live: lastLive[i] })).filter(r => r.live).map(r => ({ ...r, can: toolsOn(r.live.o.rowEl || r.live.o.el) }));
    const ready = Object.keys(TOOLS).filter(t => rows.some(r => r.can.includes(t))), tips = [], used = new Set();
    // the tools go on whatever the row has selected; the advice is for the plan's pick
    const cand = { stamp: [], seal: [], writ: [] };
    for (const r of rows) {
      const { o } = r, xp = o.xp + o.slayXp;
      if (r.can.includes('stamp') && !o.lucky) {
        const a = toPlanOption(o.src, lastSkills, lastTravel, false, true), b = toPlanOption({ ...o.src, lucky: true }, lastSkills, lastTravel, false, true);
        if (a && b) cand.stamp.push({ r, v: b.wxp - a.wxp, g: b.xp + b.slayXp - a.xp - a.slayXp });
      }
      if (r.can.includes('seal') && !o.low && !o.matShort && !(o.matIn && bank.t && (bank.items[o.matIn.id] || 0) < 2 * o.matIn.need)) cand.seal.push({ r, v: o.wxp - rate * (o.secs + o.bankSecs) / 3600, g: xp });
      if (r.can.includes('writ') && !o.lucky && !o.quest) cand.writ.push({ r, v: -(o.wxp / Math.max(1, o.secs + o.bankSecs)), g: 0 });
    }
    for (const t of Object.keys(cand)) cand[t].sort((a, b) => b.v - a.v);
    // one tool per task: if stamp and seal want the same task, give it to the one that would lose more by moving
    const S = cand.stamp[0], B = cand.seal[0];
    if (S && B && S.r === B.r) { const s2 = cand.stamp[1], b2 = cand.seal[1]; if ((s2 ? s2.v : 0) + B.v > S.v + (b2 ? b2.v : 0)) cand.stamp.shift(); else cand.seal.shift(); }
    const where = r => `task ${r.live.pos}${r.live.o.selected ? '' : ' (switch it to this pick first)'}`;
    for (const t of ['stamp', 'seal']) { const c = cand[t][0]; if (!c || c.v <= 0 && t === 'stamp') continue; used.add(c.r); tips.push({ t, r: c.r, title: `${TOOLS[t].name} → ${optName(c.r.o)}`, why: `On ${where(c.r)}. About +${kc(c.g)} XP${t === 'seal' ? ' from doing it twice with no extra walk to get there' : ''}.` }); }
    const w = cand.writ.find(c => !used.has(c.r)), best = w && writPick(rate);
    if (w && best) tips.push({ t: 'writ', r: w.r, title: `Master's Writ → ${cap(best.x.v)} ${best.x.w}`, why: `Replace ${optName(w.r.o)} (task ${w.r.live.pos}), your slowest one. Set the biggest amount and the nearest place.` });
    return { have, ready, tips };
  }
  // which tool drops would be an upgrade: same tool, higher tier than any you've owned
  function toolFam(id) { const m = id.match(/^(.+?)_t?(\d+)$/); return m ? { f: m[1].replace(/_t$/, ''), t: Number(m[2]) } : null; }
  function isUpgrade(id) { const a = toolFam(id); if (!a) return false; for (const o of Object.keys(owned)) { const b = toolFam(o); if (b && b.f === a.f && b.t >= a.t) return false; } return true; }
  function chaseList() {
    const sl = (lastSkills && lastSkills.slay && lastSkills.slay.lvl) || 1, out = [];
    for (const m of Object.values(DATA.mob)) {
      const miss = (m.drops || []).filter(d => !col[d.key]); if (!miss.length || !m.name || (m.slayReq || 1) > sl) continue;
      const r = mobRates(m.name), per = miss.reduce((a, d) => a + d.p, 0), up = miss.filter(d => isUpgrade(d.id));
      const hrs = r.secPerKill / per / 3600, val = miss.reduce((a, d) => a + d.p * (isUpgrade(d.id) ? 4 : 1), 0) / r.secPerKill;
      out.push({ m, miss, up, hrs, kills: 1 / per, val: val * (sl - (m.slayReq || 1) >= 10 ? (up.length ? 0.4 : 0.1) : 1), low: sl - (m.slayReq || 1) >= 10, measured: r.measured });
    }
    // monsters 10+ levels under you only show up when they drop something better than what you own, and come last
    return out.filter(x => !x.low || x.up.length).sort((a, b) => (a.low - b.low) || (b.val - a.val));
  }
  const raidList = () => (DATA.raids || []).filter(r => r.req <= ((lastSkills && lastSkills.slay && lastSkills.slay.lvl) || 1)).map(r => { const miss = r.rare.filter(d => !owned[d.id]); return { r, miss, up: miss.filter(d => isUpgrade(d.id)), runs: miss.length ? 1 / miss.reduce((a, d) => a + d.p, 0) : 0 }; }).filter(x => x.miss.length);

  // what the Coach recommended for each row, remembered even after you click something else
  let recKeys = new Map(), rrPrev = null, toolSeen = null;
  function noteRecs() {
    if (!lastPlan) return;
    for (const o of lastPlan.chosen.order) {
      if ((cfg.locks || {})[o.rowSig]) continue;   // you picked this one: keep what was recommended before that
      const row = (lastSlots || []).find(s => s.includes(o)) || [o];
      row.forEach(x => { recKeys.delete(optKey(x.src)); recKeys.set(optKey(x.src), x === o ? 1 : 0); });
    }
    while (recKeys.size > 300) recKeys.delete(recKeys.keys().next().value);
  }
  function addTip(x) { tipLog.unshift({ t: Date.now(), ...x }); tipLog = tipLog.slice(0, 400); set({ swTips: tipLog }); cst.dirty = true; }
  function trackResults(q) {
    // rerolls: did replacing a row the Coach marked really make the plan better?
    if (lastPlan && lastSlots) {
      const now = { score: lastPlan.chosen.score, rows: new Map(q.slots.map(s => [s[0].rowSig, s.map(optKey)])), cr: q.credits, worth: new Map(rerollList().filter(r => r.ev && rerollVerdict(r).v === 'worth').map(r => [r.sig, { g: r.gain, c: r.cost || 5 }])) };
      const pv = rrPrev;
      if (pv && pv.rows.size === now.rows.size && Number.isFinite(pv.cr) && Number.isFinite(now.cr)) {
        const gone = [...pv.rows].filter(([s]) => !now.rows.has(s)), come = [...now.rows].filter(([s]) => !pv.rows.has(s));
        if (gone.length === 1 && come.length === 1 && pv.worth.has(gone[0][0]) && pv.cr - now.cr >= pv.worth.get(gone[0][0]).c && come[0][1].some(x => gone[0][1].includes(x))) addTip({ k: 'reroll', p: Math.round(pv.worth.get(gone[0][0]).g), a: Math.round(now.score - pv.score) });
      }
      // the advisor works in the background after a new plan: keep the last row marks until the new ones are in
      if (pv && !now.worth.size && [...now.rows.keys()].join() === [...pv.rows.keys()].join()) now.worth = pv.worth;
      rrPrev = now;
    }
    // daily tools: was the tool used where the Coach said?
    const rows = [q.current, ...q.slots.map(s => s.find(o => o.selected))].filter(Boolean), seen = new Set();
    for (const o of rows) for (const t of Object.keys(TOOLS)) if (o.tool === t) seen.add(t + '|' + optKey(o));
    if (toolSeen) for (const s of seen) if (!toolSeen.set.has(s) && ![...toolSeen.set].some(x => x.startsWith(s.split('|')[0] + '|') && x.split('|')[2] === s.split('|')[2])) {
      const t = s.split('|')[0], tip = toolSeen.tips.find(x => x.t === t); if (toolSeen.ready.includes(t)) addTip({ k: 'tool', w: t, f: tip && tip.key && parseName(tip.key) && s.includes(parseName(tip.key).what) ? 1 : 0 });
    }
    const tt = toolTips(); toolSeen = { set: seen, ready: tt.ready, tips: tt.tips.map(x => ({ t: x.t, key: x.t === 'writ' ? null : x.r.o.src.name })) };
    if (tt.ready.length) alertOnce('tools|' + Math.floor(Date.now() / 864e5), 'Daily tools ready', tt.tips.map(x => x.title).join(' · ') || tt.ready.map(t => TOOLS[t].name).join(', '));
  }
  // learned: how much of the promised reroll gain you really get (moves from 1 only as results come in)
  function rerollTrust() {
    const l = tipLog.filter(x => x.k === 'reroll' && x.p > 0).slice(0, 60); if (l.length < 3) return { n: l.length, f: 1 };
    const f = l.reduce((a, x) => a + x.a, 0) / l.reduce((a, x) => a + x.p, 0);
    return { n: l.length, raw: f, f: clamp(1 + l.length / (l.length + 8) * (f - 1), 0.3, 1.5) };
  }
  function resultsHtml() {
    const T = track.tasks.filter(r => r.act > 0), grp = v => { const l = T.filter(r => r.cp === v), a = sum(l.map(r => r.act)); return { n: l.length, r: a ? sum(l.map(r => r.xp)) / a * 3600 : null }; };
    const c = grp(1), m = grp(0), pr = T.filter(r => r.cp === 1 && r.pu && r.xu), good = pr.filter(r => r.xp / r.act >= 0.9 * r.xu / r.pu).length, rr = tipLog.filter(x => x.k === 'reroll'), tr = rerollTrust(), tl = tipLog.filter(x => x.k === 'tool');
    const row = (a, b, tip) => `<tr title="${esc(tip || '')}"><td>${a}</td><td><b>${b}</b></td></tr>`;
    if (!c.n && !m.n && !rr.length && !tl.length) return '<div class="m">Nothing measured yet. This fills in as you finish tasks, on any connected device.</div>';
    return `<table>${row(`Coach's picks (${c.n} task${c.n === 1 ? '' : 's'})`, c.r === null ? '—' : kc(c.r) + '/h', 'XP per hour while working, walking not included')}${row(`Your own picks (${m.n})`, m.r === null ? '—' : kc(m.r) + '/h', 'Tasks where you chose something else')}${pr.length ? row('Did as well as predicted', `${good} of ${pr.length}`, 'At least 90% of the predicted XP per hour') : ''}${rr.length ? row(`Rerolls that helped`, `${rr.filter(x => x.a > 0).length} of ${rr.length}`) : ''}${tl.length ? row('Daily tools used where suggested', `${tl.filter(x => x.f).length} of ${tl.length}`) : ''}</table>
      ${tr.n >= 3 ? `<div class="m">Rerolls have given ${Math.round(tr.raw * 100)}% of what was predicted, so the Coach now counts them at ${Math.round(tr.f * 100)}%.</div>` : ''}`;
  }
  const itemImg = id => `<img src="/assets/icons/items/${esc(id)}.png" alt="">`;
  function tipsHtml() {
    const tt = toolTips(), ch = chaseList().slice(0, 6), rl = raidList();
    const names = l => l.slice(0, 4).map(d => { const f = toolFam(d.id); return (f ? `T${f.t} ` : '') + esc(d.name); }).join(', ') + (l.length > 4 ? ` +${l.length - 4} more` : '');
    let h = '<div class="sec" style="margin-top:0">Daily tools</div>';
    if (!tt.have.length) h += '<div class="m">You don\'t have the Lucky Stamp, Bounty Seal or Master\'s Writ yet (or your bank hasn\'t been read). They come from the Mastery trial quests.</div>';
    else if (!lastPlan) h += '<div class="m">Waiting for your queue.</div>';
    else if (!tt.ready.length) h += `<div class="m">Used for today. New ones at ${resetTxt()}.</div>`;
    else h += tt.tips.map(x => `<div class="tip">${itemImg(TOOLS[x.t].id)}<div><b>${esc(x.title)}</b><div class="m">${esc(x.why)}</div></div></div>`).join('') + `<div class="m">${tt.tips.length ? 'Use them' : 'Ready, but nothing in this queue is worth one yet. Use them'} before ${resetTxt()}, when they reset.</div>`;
    h += '<div class="sec">Drops worth chasing</div>' + (ch.length ? ch.map(x => `<div class="tip">${itemImg((x.up[0] || x.miss[0]).id)}<div><b>${esc(x.m.name)}</b> <span class="m">~${x.hrs < 1 ? Math.max(1, Math.round(x.hrs * 60)) + ' min' : x.hrs < 10 ? x.hrs.toFixed(1) + ' h' : Math.round(x.hrs) + ' h'} per new drop${x.measured ? '' : ' (estimate)'}</span><div class="m">${x.up.length ? `Better than what you own: ${names(x.up)}. ` : ''}${x.miss.length > x.up.length ? `${x.up.length ? 'Also m' : 'M'}issing ${names(x.miss.filter(d => !x.up.includes(d)))}.` : ''}${x.low ? ' 10+ levels under you, so low XP.' : ''}</div></div></div>`).join('') : '<div class="m">You have every unique drop you can get at your Slay level.</div>');
    if (rl.length) h += '<div class="sec">Dungeons</div>' + rl.map(x => `<div class="tip">${itemImg((x.up[0] || x.miss[0]).id)}<div><b>${esc(x.r.name)}</b> <span class="m">${x.r.rare.length - x.miss.length}/${x.r.rare.length}, ~${Math.max(1, Math.round(x.runs))} runs per new rare</span><div class="m">${x.up.length ? `Better than what you own: ${names(x.up)}.` : `Missing ${names(x.miss)}.`}</div></div></div>`).join('');
    h += '<div class="sec">What paid off</div>' + resultsHtml();
    h += `<div class="sec">Devices</div><div class="m">${cloudOn() ? `Sharing with ${Object.keys(cloud.devs).length || 'no'} other device${Object.keys(cloud.devs).length === 1 ? '' : 's'}, checked ${ago(cloud.lastPull)}.` : 'This device learns on its own.'} <button class="btn" id="goSync">${cloudOn() ? 'Details' : 'Set up sharing'}</button></div>`;
    return h;
  }
