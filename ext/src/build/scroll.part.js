  // ---------- 2.1.2: treasure scrolls — how many Bard makes, how fast Discover uses them, and which to do next ----------
  // Game rules: a Bard task of tier T can roll scrolls T0..T+1, each about 1 in 300 per action. You can hold 1 + your
  // Enchanted Lenses of each tier. A tier T scroll has ceil((T+1)/2) steps. Discover finishes a step 2% (level 1) to 10%
  // (level 99) of the time, for scrolls up to one tier above it. Your own results take over as they come in.
  const scTop = t => Math.min(10, (t ?? 0) + 1), scSteps = t => Math.ceil((t + 1) / 2);
  const scPrior = t => { const k2 = scTop(t) + 1; return k2 / (297 + k2); };
  let scrolls = null, scPrev = null, scDom = '';   // scrolls = { held: {tier: n}, left: {tier: steps left}, n, steps }
  function readScrolls() {
    const sl = [...document.querySelectorAll('.inv-slot.bank-slot')]; if (sl.length < 30) return null;   // bank not on the page
    const s = { held: {}, left: {}, n: 0, steps: 0, sig: '', vis: sl[0].getClientRects().length > 0 };
    for (const e of sl) {
      const im = e.querySelector('img'), m = im && (im.getAttribute('src') || '').match(/treasure_scroll_t(\d+)\./); if (!m || e.classList.contains('bank-placeholder')) continue;
      const t = Number(m[1]), st = e.textContent.match(/Steps:\s*(\d+)\s*\/\s*(\d+)/), left = st ? Math.max(0, st[2] - st[1]) : scSteps(t);
      scAdd(s, t, 1, left); s.sig += t + ':' + left + ' ';
    }
    return s;
  }
  function scAdd(s, t, n, steps) { const h = Math.max(0, (s.held[t] || 0) + n), l = h ? Math.max(0, (s.left[t] || 0) + steps) : 0; s.n += h - (s.held[t] || 0); s.steps += l - (s.left[t] || 0); s.held[t] = h; s.left[t] = l; }
  const scSave = () => { bank.scr = { held: scrolls.held, left: scrolls.left, n: scrolls.n, steps: scrolls.steps, t: Date.now() }; store.saveBank(); };
  function scCap() { const seen = scrolls ? Math.max(1, ...Object.values(scrolls.held)) : 1; return Math.max(seen, 1 + Object.keys(owned).filter(i => /^enchanted_lens_/.test(i)).length); }
  const scStats = () => { track.route = track.route || { endBank: { y: 0, n: 0 }, procBank: { y: 0, n: 0 }, log: [] }; return track.route.sc || (track.route.sc = { bard: {}, disc: { n: 0, steps: 0, fin: 0 } }); };
  function bardRate(t) { const p = scPrior(t), b = scStats().bard[t]; return b ? (b.got + p * 300) / (b.n + 300) : p; }
  function stepRate() { const l = clamp((lastSkills && lastSkills.discover && lastSkills.discover.lvl) || 1, 1, 99), p = 0.02 + (l - 1) / 98 * 0.08, d = scStats().disc; return d ? (d.steps + p * 200) / (d.n + 200) : p; }
  // The game shows a banner for every scroll found, step done and chest earned, and keeps it up for 2+ seconds. The bank
  // is only redrawn while it's open, so it is used to correct the number held, not to count.
  function scBanner(el) {
    const c = String(el.className), kind = /^celeb-scroll-complete\b/.test(c) ? 'fin' : /^celeb-scroll-step\b/.test(c) ? 'step' : /^celeb-scroll\b/.test(c) ? 'got' : ''; if (!kind) return;
    const im = el.querySelector('img'), m = im && (im.getAttribute('src') || '').match(/_t(\d+)\./); if (!m) return;
    const t = Number(m[1]), pr = el.textContent.match(/(\d+)\s*\/\s*(\d+)/), all = Number((el.textContent.match(/(\d+)\s+steps?\b/) || [])[1]) || scSteps(t), now = Date.now(), st = scStats(), v = scPrev ? scPrev.v : '';
    if (!scrolls) scrolls = { held: {}, left: {}, n: 0, steps: 0 };
    const recent = r => r && (r.v === v) ? r : null, r = recent(sess.task) || track.tasks.find(x => x.v === v && now - x.t < 15000);
    if (kind === 'got') { scAdd(scrolls, t, 1, all); if (v === 'bard') { const b = st.bard[scPrev.tier] || (st.bard[scPrev.tier] = { n: 0, got: 0 }); b.got++; if (r) r.sg = (r.sg || 0) + 1; } }
    // the last step may come as its own banner or only as the chest
    if (kind === 'step' || (kind === 'fin' && !(scBanner.last && scBanner.last.t === t && now - scBanner.last.at < 15000))) { scAdd(scrolls, t, 0, -1); if (v === 'discover') { st.disc.steps++; if (r) r.ss = (r.ss || 0) + 1; } }
    if (kind === 'step' && pr && pr[1] === pr[2]) scBanner.last = { t, at: now };
    if (kind === 'fin') { scBanner.last = null; scAdd(scrolls, t, -1, 0); if (v === 'discover') { st.disc.fin++; if (r) { r.sf = (r.sf || 0) + 1; r.ss = r.ss || 0; } } }
    scSave(); store.saveTrack(); lastQueueSig = '';
  }
  new MutationObserver(ms => { for (const m of ms) for (const e of m.addedNodes) if (e.nodeType === 1 && /^celeb-scroll/.test(String(e.className))) { try { scBanner(e); } catch (x) { /* ignore */ } } }).observe(document.documentElement, { childList: true, subtree: true });
  function trackScrolls(q) {
    const dom = readScrolls(), cur = q.current && parseName(q.current.name), done = q.current ? num(q.current.qtyNow || '') : NaN, pv = scPrev;
    if (!scrolls && bank.scr && Date.now() - bank.scr.t < 7 * 864e5) scrolls = { held: { ...bank.scr.held }, left: { ...bank.scr.left }, n: bank.scr.n, steps: bank.scr.steps };
    if (dom && (!scrolls || dom.vis || (scDom !== '' && dom.sig + '|' !== scDom))) { const ch = !scrolls || dom.n !== scrolls.n || dom.steps !== scrolls.steps; scrolls = { held: dom.held, left: dom.left, n: dom.n, steps: dom.steps }; if (ch) { scSave(); lastQueueSig = ''; } }
    if (dom) scDom = dom.sig + '|';
    scPrev = cur && Number.isFinite(done) ? { v: cur.verb, tier: cur.tier || 0, name: q.current.name, qty: cur.qty, done } : null;
    if (!pv || !(pv.v === 'bard' || pv.v === 'discover') || (sess.lastGap || 0) > 30) return;
    // the same task went on, or it has just ended (its last few actions are counted then)
    const same = scPrev && scPrev.name === pv.name && done >= pv.done, dk = same ? done - pv.done : (pv.qty - pv.done <= 10 ? pv.qty - pv.done : 0);
    if (!(dk > 0)) return;
    const tiers = [...Array(scTop(pv.tier) + 1).keys()], st = scStats(), r = same ? sess.task : track.tasks.find(x => x.v === pv.v && Date.now() - x.t < 15000);
    if (pv.v === 'bard') {
      const cap2 = scCap(), open = scrolls ? tiers.filter(t => (scrolls.held[t] || 0) < cap2).length / tiers.length : 1;   // a full tier can't give any, so those actions don't count against the rate
      const b = st.bard[pv.tier] || (st.bard[pv.tier] = { n: 0, got: 0 }); b.n += dk * open; if (r) r.sg = r.sg || 0;
    } else if (scrolls && tiers.some(t => (scrolls.left[t] || 0) > 0)) { st.disc.n += dk; if (r) r.ss = r.ss || 0; }
    store.saveTrack();
  }
  // what the planner needs: scrolls held and steps left per tier, the limit, and what the running task will still add or use
  function scPlan(cur) {
    if (!scrolls) return null;
    const p = cur && parseName(cur.name), done = cur ? num(cur.qtyNow || '') : NaN;
    return { held: { ...scrolls.held }, left: { ...scrolls.left }, cap: scCap(), cur: p && (p.verb === 'bard' || p.verb === 'discover') && Number.isFinite(done) ? { skill: p.verb, scT: p.tier || 0, scN: Math.max(0, p.qty - done) * (p.verb === 'bard' ? bardRate(p.tier || 0) : stepRate()) } : null };
  }
  function scrollsHtml() {
    const st = scStats(), per = r => (r > 0 ? Math.round(1 / r) : '—'), row = (a, b) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`;
    const bt = Object.entries(st.bard).filter(([, b]) => b.n >= 20).sort((a, b) => b[0] - a[0]), lvT = Math.min(10, Math.floor(((lastSkills && lastSkills.bard && lastSkills.bard.lvl) || 1) / 10));
    const T = bt.length ? Number(bt[0][0]) : lvT, br = bardRate(T), sr = stepRate(), avg = [...Array(scTop(T) + 1).keys()].reduce((a, t) => a + scSteps(t), 0) / (scTop(T) + 1);
    const cap2 = scCap(), room = scrolls ? [...Array(scTop(T) + 1).keys()].reduce((a, t) => a + Math.max(0, cap2 - (scrolls.held[t] || 0)), 0) : null, max = cap2 * (scTop(T) + 1);
    let h = '<div class="sec">Scrolls: Bard and Discover</div>';
    if (scrolls) h += `<div class="m">You hold <b>${scrolls.n}</b> scroll${scrolls.n === 1 ? '' : 's'} with <b>${scrolls.steps}</b> steps left, room for ${room} more. ${!scrolls.n ? 'Do a <b>Bard</b> task next.' : room < max * 0.25 ? 'Nearly full: do <b>Discover</b> next.' : `That's about ${Math.round(scrolls.steps / sr)} Discover actions' worth.`}</div>`;
    else h += '<div class="m">Open your bank once so the Coach can count your scrolls.</div>';
    h += '<table>' + bt.map(([t, b]) => row(`Bard T${t}: actions per scroll (${Math.round(b.n)} measured)`, b.got ? per(b.got / b.n) : 'none yet')).join('') + (bt.length ? '' : row(`Bard T${T}: actions per scroll (game odds)`, per(br)));
    h += row(st.disc.n >= 20 ? `Discover: actions per step (${Math.round(st.disc.n)} measured)` : 'Discover: actions per step (game odds)', st.disc.n >= 20 ? (st.disc.steps ? per(st.disc.steps / st.disc.n) : 'none yet') : per(sr));
    if (st.disc.fin >= 3) h += row('Discover: actions per finished scroll', Math.round(st.disc.n / st.disc.fin));
    h += row('To stay even, for every 100 Bard do', `${Math.round(100 * br * avg / sr)} Discover`) + '</table>';
    const bn = Object.values(st.bard).reduce((a, x) => a + x.n, 0), bg = Object.values(st.bard).reduce((a, x) => a + x.got, 0);
    if (bn > 200 && !bg) h += '<div class="status todo" style="font-weight:500">No scrolls seen in ' + Math.round(bn) + ' Bard actions. Check that Scroll Drops, Scroll Steps and Scroll Completions are on in the game\'s notification settings: the Coach counts those banners.</div>';
    const last = track.tasks.filter(r => r.sg !== undefined || r.ss !== undefined).slice(0, 4);
    if (last.length) h += last.map(r => `<div class="m">${r.n} ${esc(r.w)}: ${r.v === 'bard' ? `${r.sg} scroll${r.sg === 1 ? '' : 's'}${r.sg ? `, 1 per ${Math.round(r.n / r.sg)}` : ''}` : `${r.ss} step${r.ss === 1 ? '' : 's'}, ${r.sf || 0} finished`}</div>`).join('');
    return h;
  }
