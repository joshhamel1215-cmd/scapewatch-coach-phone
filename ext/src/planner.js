// Scapewatch Coach planner: picks one option per queue slot AND the run order, maximising weighted XP/hr.
// Port of the scapewatch-task-order plan.py (real bank-to-bank walking paths).
(function (root) {
  'use strict';
  const AB = { fi: 'fish', co: 'cook', mi: 'mine', sm: 'smith', fo: 'forage', cr: 'craft', in: 'invoke', im: 'imbue',
    fa: 'farm', br: 'brew', pl: 'plunder', ba: 'barter', bd: 'bard', di: 'discover', vi: 'vigor' };

  function loadWorld(text) {
    const banks = [], Drows = [], nodes = {};
    for (const raw of text.split('\n')) {
      const line = raw.replace(/\r$/, '');
      if (!line || line.startsWith('#')) continue;
      const p = line.split('|');
      if (/^B\d+$/.test(p[0])) {
        const [x, y] = p[2].split(',').map(Number);
        banks.push(p[1]);
        nodes[p[1].toLowerCase()] = { name: p[1], t: 'B', x, y, b: banks.length - 1, w: 0, sk: {} };
      } else if (/^D\d+$/.test(p[0])) {
        Drows.push(p[1].split(',').filter(Boolean).map(v => 10 * Number(v)));
      } else {
        const [x, y] = p[2].split(',').map(Number);
        const sk = {};
        (p[5] || '').replace(/([A-Z][a-z])(\d+)-(\d+)/g, (m, c, lo, hi) => { sk[AB[c.toLowerCase()]] = [Number(lo), Number(hi)]; });
        nodes[p[0].toLowerCase()] = { name: p[0], t: p[1], x, y, b: p[3] === '' ? null : Number(p[3]), w: Number(p[4]), sk };
      }
    }
    const n = banks.length, D = Array.from({ length: n }, () => new Array(n).fill(0));
    Drows.forEach((row, i) => row.forEach((d, k) => { D[i][i + 1 + k] = d; D[i + 1 + k][i] = d; }));
    const bl = banks.map(b => nodes[b.toLowerCase()]);
    for (const nd of Object.values(nodes)) {
      if (nd.b === null) { // raids / fortress: nearest bank, straight line x1.3
        let bi = 0, bd = Infinity;
        bl.forEach((b, i) => { const d = Math.hypot(b.x - nd.x, b.y - nd.y); if (d < bd) { bd = d; bi = i; } });
        nd.b = bi; nd.w = Math.round(1.3 * bd);
      }
    }
    return { nodes, D };
  }

  function findNode(world, q) {
    if (!q) return null;
    const k = q.toLowerCase().trim();
    if (world.nodes[k]) return world.nodes[k];
    let hits = Object.entries(world.nodes).filter(([kk]) => kk.includes(k));
    if (hits.length === 1) return hits[0][1];
    const toks = k.split(/\s+/);
    hits = Object.entries(world.nodes).filter(([kk]) => toks.every(t => kk.includes(t)));
    return hits.length === 1 ? hits[0][1] : null;
  }

  function makeTravel(world, vigor, speedPct) {
    const speed = (10 + (vigor + 1) * (0.1 + 0.0005 * vigor)) * (1 + (speedPct || 0) / 100);
    const px = (a, b) => {
      if (a === b) return 0;
      if (a.b === b.b) return Math.min(1.25 * Math.hypot(a.x - b.x, a.y - b.y), a.w + b.w);
      return a.w + world.D[a.b][b.b] + b.w;
    };
    return { speed, T: (a, b) => px(a, b) / speed };
  }

  // 1.16: one leg of the route, from where the last task ENDED to where this task starts working.
  // A task that banks ends at its nearest bank (o.end); a processing task collects its materials at the bank on the
  // way in (o.via). Long walks between towns already pass through those banks, so this costs nothing extra there.
  function leg(travel, from, o) {
    if (!o || !o.node) return travel.T(from, o);
    return o.via ? travel.T(from, o.via) + travel.T(o.via, o.node) : travel.T(from, o.node);
  }
  const endOf = o => (o && o.node ? o.end || o.node : o);

  // Held-Karp shortest open path from start through all points. Returns {order, cost}.
  function bestOrder(M, idx) { // M[i][j] travel time; index 0 = start; idx = list of point indices
    const n = idx.length;
    if (n === 0) return { order: [], cost: 0 };
    if (n > 10) return nn2opt(M, idx);
    const FULL = 1 << n, INF = 1e18;
    const dp = new Float64Array(FULL * n).fill(INF), par = new Int8Array(FULL * n).fill(-1);
    for (let j = 0; j < n; j++) dp[(1 << j) * n + j] = M[0][idx[j]];
    for (let mask = 1; mask < FULL; mask++) {
      for (let j = 0; j < n; j++) {
        const v = dp[mask * n + j];
        if (v >= INF || !(mask & (1 << j))) continue;
        for (let k = 0; k < n; k++) {
          if (mask & (1 << k)) continue;
          const nm = mask | (1 << k), c = v + M[idx[j]][idx[k]];
          if (c < dp[nm * n + k]) { dp[nm * n + k] = c; par[nm * n + k] = j; }
        }
      }
    }
    let best = INF, last = -1, mask = FULL - 1;
    for (let j = 0; j < n; j++) if (dp[mask * n + j] < best) { best = dp[mask * n + j]; last = j; }
    const order = [];
    while (last >= 0) { order.push(idx[last]); const p = par[mask * n + last]; mask &= ~(1 << last); last = p; }
    return { order: order.reverse(), cost: best };
  }
  function nn2opt(M, idx) {
    const left = idx.slice(), order = []; let p = 0;
    while (left.length) { let bi = 0; left.forEach((v, i) => { if (M[p][v] < M[p][left[bi]]) bi = i; }); p = left[bi]; order.push(p); left.splice(bi, 1); }
    const cost = o => { let c = 0, q = 0; for (const v of o) { c += M[q][v]; q = v; } return c; };
    let imp = true, cur = order;
    while (imp) {
      imp = false;
      for (let a = 0; a < cur.length - 1; a++) for (let b = a + 2; b <= cur.length; b++) {
        const o2 = cur.slice(0, a).concat(cur.slice(a, b).reverse(), cur.slice(b));
        if (cost(o2) < cost(cur) - 1e-6) { cur = o2; imp = true; }
      }
    }
    return { order: cur, cost: cost(cur) };
  }

  // slots: [[opt,...],...]; opt = {node, secs, xp, slayXp, bankSecs, lucky, quest, ...}
  function plan(slots, start, travel, cfg) {
    const slw = cfg.slayWeight, tol = cfg.keepFlaggedPct / 100, reorder = cfg.reorder !== false;
    // flat point list: 0 = start
    const pts = [start]; const optIds = slots.map(s => s.map(o => { pts.push(o.node); return pts.length - 1; }));
    const flat = [null]; slots.forEach(s => s.forEach(o => flat.push(o)));
    const M = pts.map((a, i) => pts.map((b, j) => (j === 0 ? 0 : leg(travel, i === 0 ? start : endOf(flat[i]), flat[j]))));
    // Tasks at the same spot (e.g. two "Kill … Feeble Zombie" slots) always run back to back, biggest first.
    // By the triangle inequality this never adds walking.
    const groupSameNode = r => {
      const groups = new Map();
      for (const v of r.order) { const key = flat[v].node.name; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(v); }
      const order = [];
      for (const g of groups.values()) order.push(...g.sort((a, b) => (flat[b].qty || 0) - (flat[a].qty || 0)));
      let c = 0, q = 0; for (const v of order) { c += M[q][v]; q = v; }
      return c <= r.cost + 1e-6 ? { order, cost: c } : r;
    };
    const valOf = o => (o.wxp !== undefined ? o.wxp : o.xp + slw * o.slayXp);
    // Score one run order. Order matters for two things:
    //  - Bard rolls a scroll, Discover uses it: a Bard task while a scroll is already held is worth nothing.
    //    1.20: and a Discover task with NO scroll held (none banked, no Bard earlier in this order) is worth nothing
    //    either — there are no pages to follow to a chest (cfg.discoverNeedsScroll, on by default).
    //  - Quest steps: a quest has ONE step pointer. A task only pays its step's reward if it IS the current step
    //    when it runs; that moves the pointer on. A 2nd task for the same step pays nothing; a later step's task
    //    pays only if the steps before it ran earlier in this order.
    const scoreOrder = (order, idx) => {
      let cost = 0, q = 0; for (const v of order) { cost += M[q][v]; q = v; }
      let held = cfg.scrollCount !== undefined && cfg.scrollCount !== null ? cfg.scrollCount : (cfg.hasScroll ? 1 : 0); const bad = new Set(), qDead = new Set();
      const ptr = Object.assign({}, cfg.questPtr || {});
      let work = 0, xp = 0, sl = 0, fl = 0, wx = 0, lump = 0;
      // 1.15: materials and food simulated through the run order. A processing task only gets full XP for the
      // materials still in the bank when it runs (earlier tasks may use them up, earlier gathering may add to them);
      // the rest falls back to scrap at half XP. Kill tasks eat food; Cook tasks add it.
      const stock = cfg.stock ? Object.assign({}, cfg.stock) : null;
      const short = new Map(), fed = new Map(), foodOut = new Map(); let shortFix = 0, foodFix = 0;
      let food = cfg.food !== undefined && cfg.food !== null ? cfg.food : null, foodLow = food;
      const makes = new Set(), cooks = order.some(v => flat[v].foodOut > 0);
      for (const v of order) { const o = flat[v]; if (o.matOut && o.matOut.id) makes.add(o.matOut.id); }
      const bards = order.some(v => flat[v].skill === 'bard');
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
      // 2.6: with cfg.scrollMax or more scrolls held, another Bard is worth nothing, and every useful Discover goes before
      // it however long the walk is (inv counts the pairs that are the wrong way round). Once the Discovers before it have
      // brought the pile under the limit, Bard counts again. Bard for the quest step you're on is left alone.
      const sMax = cfg.scrollMax > 0 ? cfg.scrollMax : Infinity, pile = () => (S ? Object.values(S.held).reduce((a, x) => a + x, 0) : held);
      const full = new Set(); let inv = 0, early = 0;
      for (const v of order) {
        const o = flat[v], over = o.skill === 'bard' && pile() >= sMax - 1e-6;
        let mf = 1, sim = false;
        if (stock && o.matIn && o.matIn.id && o.matIn.id in stock) {
          sim = true;
          const have = Math.max(0, stock[o.matIn.id]), need = o.matIn.need, use = Math.min(have, need);
          stock[o.matIn.id] = have - use;
          if (need > use) { mf = 1 - 0.5 * (need - use) / need; short.set(v, { need, have }); if (makes.has(o.matIn.id)) shortFix++; }
          else if (have > (cfg.stock[o.matIn.id] || 0) - 1e-9 && need > (cfg.stock[o.matIn.id] || 0)) fed.set(v, true);
        }
        if (stock && o.matOut && o.matOut.id && o.matOut.id in stock) stock[o.matOut.id] += o.matOut.n;
        if (food !== null) {
          if (o.foodUse) { food -= o.foodUse; if (food < 0) { foodOut.set(v, -food); if (cooks) foodFix++; } }
          if (o.foodOut) food += o.foodOut * mf;
          foodLow = Math.min(foodLow, food);
        }
        const xpU = sim ? o.xpFull * mf : o.xp, wxU = sim ? o.wxpFull * mf : null;
        let sf = 1;
        if (S && (o.skill === 'bard' || (o.skill === 'discover' && cfg.discoverNeedsScroll))) { sf = useScr(o.skill, o.scT || 0, o.scN || 0); if (sf < 0.15) bad.add(v); if (sf < 0.6) shortFix++; }
        else if (S && o.skill === 'discover') useScr('discover', o.scT || 0, o.scN || 0);
        else if (o.skill === 'bard') { if (held > 0) bad.add(v); held++; }
        else if (o.skill === 'discover') { if (held <= 0 && cfg.discoverNeedsScroll) { bad.add(v); if (bards) shortFix++; } held = Math.max(0, held - 1); }
        let qOk = false;
        if (o.qk) {
          const cur = ptr[o.qk] !== undefined ? ptr[o.qk] : (o.qFuture ? null : o.qn);
          if (cur !== null && o.qn === cur) { qOk = true; ptr[o.qk] = o.qn + 1; } else qDead.add(v);
        }
        if (over) { bad.add(v); full.add(v); if (!qOk) early++; }
        else if (o.skill === 'discover' && !bad.has(v)) inv += early;
        work += o.secs + o.bankSecs; xp += xpU; sl += o.slayXp;
        // running out of food mid-fight: count only a quarter of that kill task (you'd have to stop and restock)
        if (!bad.has(v)) wx += (wxU !== null ? wxU : valOf(o)) * sf * (foodOut.has(v) ? 0.25 : 1);
        if (!o.qk || qOk) lump += o.lump || 0;
        if (!o.low && (o.lucky || (o.qk ? qOk && !o.qOff : o.quest))) fl++;   // 1.22.1: quests outside Quest focus don't count as kept picks
      }
      const tot = work + cost; let late = 0; if (S) order.forEach((v, i) => { if (bad.has(v)) late += 0.01 * (order.length - 1 - i) / order.length; });
      return { order, cost, bad, full, inv, qDead, short, fed, foodOut, foodEnd: food, foodLow, fix: shortFix + foodFix, work, xp, sl, fl, lump, score: wx / tot * 3600 * (1 - Math.min(0.05, late)) + lump, xph: (xp + sl) / tot * 3600 };
    };
    const evaluate = pk => {
      const idx = pk.map((k, i) => optIds[i][k]);
      let r;
      if (reorder) r = groupSameNode(bestOrder(M, idx));
      else { let c = 0, q = 0; for (const v of idx) { c += M[q][v]; q = v; } r = { order: idx, cost: c }; }
      let best = scoreOrder(r.order, idx);
      // something is wasted (Bard with a scroll held, Discover with none, or a quest step out of turn): try moving
      // single tasks (also when materials or food run short and another task in this queue could cover it if run earlier)
      for (let guard = 0; reorder && guard < (best.bad.size || best.qDead.size ? idx.length : 2) && (best.bad.size || best.qDead.size || best.fix); guard++) {
        let imp = null;
        const ord = best.order;
        for (let a = 0; a < ord.length; a++) for (let b = 0; b < ord.length; b++) {
          if (a === b) continue;
          const o2 = ord.slice(); const [x] = o2.splice(a, 1); o2.splice(b, 0, x);
          const sc = scoreOrder(o2, idx);
          const than = imp || best;
          if (sc.inv < than.inv || (sc.inv === than.inv && sc.score > than.score + 1e-6)) imp = sc;
        }
        if (!imp) break;
        best = imp;
      }
      const b = best;
      // one-time rewards (a quest's reward share) are added once, not spread over the queue's time,
      // so they decide whether to take the quest pick without making short, low-XP picks look better elsewhere
      const byOpt = m => new Map([...m].map(([v, x]) => [flat[v], x]));
      return { pk, order: b.order.map(v => flat[v]), wasted: [...b.bad].map(v => flat[v]), scrollFull: [...b.full].map(v => flat[v]), questDead: [...b.qDead].map(v => flat[v]),
        short: byOpt(b.short), fed: byOpt(b.fed), foodOut: byOpt(b.foodOut), foodEnd: b.foodEnd, foodLow: b.foodLow,
        walk: b.cost, work: b.work, xp: b.xp, slay: b.sl, flags: b.fl, lump: b.lump, score: b.score, xph: b.xph };
    };
    const n = slots.length;
    let combos = 1; slots.forEach(s => { combos *= s.length; });
    let cands = [], evFn = null, seenAll = null;
    if (n === 0) return null;
    if (n <= 7 && combos <= 2200) {
      const pk = new Array(n).fill(0);
      const rec = i => { if (i === n) { cands.push(evaluate(pk.slice())); return; } for (let k = 0; k < slots[i].length; k++) { pk[i] = k; rec(i + 1); } };
      rec(0);
    } else { // local search over picks, two objectives (pure score, then keep-flagged)
      const seen = new Map(); seenAll = seen;
      const ev = pk => { const key = pk.join(','); if (!seen.has(key)) seen.set(key, evaluate(pk)); return seen.get(key); };
      const climb = (obj, startPk) => {
        let pk = startPk, imp = true;
        while (imp) {
          imp = false;
          for (let i = 0; i < n; i++) for (let k = 0; k < slots[i].length; k++) {
            if (k === pk[i]) continue;
            const q = pk.slice(); q[i] = k;
            if (obj(ev(q)) > obj(ev(pk)) + 1e-9) { pk = q; imp = true; }
          }
        }
        return pk;
      };
      // phone 2.0: a fixed-seed shuffle, so the same queue always gets the same answer (no flip-flopping between taps)
      let seed = 2463534242; const rand = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
      const rnd = () => slots.map(s => Math.floor(rand() * s.length));
      let bestPure = null;
      for (let r = 0; r < 24; r++) { const pk = climb(c => c.score, r ? rnd() : slots.map(() => 0)); const c = ev(pk); if (!bestPure || c.score > bestPure.score) bestPure = c; }
      const thr = bestPure.score * (1 - tol);
      const flagObj = c => (c.score >= thr ? 1e6 * c.flags + c.score : c.score - 1e9);
      const flagStart = slots.map(s => { const f = s.findIndex(o => o.lucky || o.quest); return f >= 0 ? f : 0; });
      for (let r = 0; r < 12; r++) climb(flagObj, r ? rnd() : flagStart);
      cands = [...seen.values()]; evFn = ev;
    }
    cands.sort((a, b) => b.score - a.score);
    const top = cands[0], thr = top.score * (1 - tol);
    const ok = cands.filter(c => c.score >= thr);
    let chosen = ok[0];
    for (const c of ok) if (c.flags > chosen.flags || (c.flags === chosen.flags && c.score > chosen.score)) chosen = c;
    // 1.16: what the WHOLE plan (picks, run order, walking, bank trips, quests, materials) is worth if you pick a
    // given option instead: the best plan found that uses it. Exact when every combination was tried; otherwise
    // every single swap from the chosen plan is tried first, so each option has at least that.
    if (evFn) { for (let i = 0; i < n; i++) for (let k = 0; k < slots[i].length; k++) if (k !== chosen.pk[i]) { const q = chosen.pk.slice(); q[i] = k; evFn(q); } cands = [...seenAll.values()]; }
    const alt = new Map();
    for (const c of cands) c.pk.forEach((k, i) => { const o = slots[i][k], v = alt.get(o); if (!v || c.score > v.score) alt.set(o, { score: c.score, xph: c.xph, c }); });   // 1.22: keep the plan itself, so the Coach can say WHY it lost
    return { chosen, top, speed: travel.speed, alt };
  }

  root.SWPlanner = { loadWorld, findNode, makeTravel, plan, bestOrder, leg, endOf };
})(typeof window !== 'undefined' ? window : globalThis);
