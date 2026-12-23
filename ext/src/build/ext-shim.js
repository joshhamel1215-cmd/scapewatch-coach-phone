// Runs the Coach as a user script (2.2: code that updates itself). Saved data and messages go through the extension's
// background page, so everything stays in the same place as before and out of reach of the game's own scripts.
const chrome = (function () {
  const real = globalThis.chrome.runtime, wait = new Map(), msgL = [], chgL = [];
  let port = null, seq = 0, tries = 0;
  const rt = { lastError: undefined };
  const settle = (cb, r, err) => { if (!cb) return; rt.lastError = err ? { message: err } : undefined; try { cb(r); } finally { rt.lastError = undefined; } };
  const open = () => {
    port = real.connect({ name: 'swc' });
    port.onMessage.addListener(m => {
      tries = 0;
      if (m.id) { const w = wait.get(m.id); if (w) { wait.delete(m.id); settle(w.cb, m.r, m.err); } return; }
      if (m.changed) { for (const f of chgL) f(m.changed, m.area); return; }
      if (m.ask) { let done = false; const rep = r => { if (!done) { done = true; try { port.postMessage({ ans: m.ask, r }); } catch (e) { /* ignore */ } } }; for (const f of msgL) f(m.msg, {}, rep); }
    });
    // the background page sleeps now and then: connect again and repeat what wasn't answered
    port.onDisconnect.addListener(() => { port = null; if (tries++ < 20) setTimeout(() => { if (!port) try { open(); for (const [id, w] of wait) port.postMessage({ id, ...w.m }); } catch (e) { port = null; } }, Math.min(5000, 100 * tries)); });
  };
  const call = (m, cb) => {
    const id = ++seq; wait.set(id, { m, cb });
    try { if (!port) open(); port.postMessage({ id, ...m }); } catch (e) { wait.delete(id); settle(cb, undefined, String(e.message || e)); }
  };
  const area = a => ({ get: (k, cb) => call({ st: a, op: 'get', arg: k === undefined ? null : k }, cb), set: (o, cb) => call({ st: a, op: 'set', arg: o }, cb), remove: (k, cb) => call({ st: a, op: 'remove', arg: k }, cb) });
  return {
    storage: { local: area('local'), sync: area('sync'), onChanged: { addListener: f => chgL.push(f) } },
    runtime: Object.assign(rt, { getManifest: () => ({ version: SWC_VERSION }), onMessage: { addListener: f => msgL.push(f) }, sendMessage: (m, cb) => call({ msg: m }, cb) })
  };
})();
