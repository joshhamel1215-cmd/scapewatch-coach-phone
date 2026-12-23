const c = document.getElementById('c');
const POS = ['1st', '2nd', '3rd'];
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function show(html) { c.innerHTML = html; }
chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
  const tab = tabs[0];
  if (!tab) return show('<div class="msg">No active tab.</div>');
  chrome.runtime.sendMessage({ type: 'swc-relay', tabId: tab.id, msg: { type: 'swc-getplan' } }, r => {
    if (chrome.runtime.lastError || !r) {
      return show('<div class="msg">The Coach isn\'t running on this tab.<br><br>Open play.scapewatch.com in this tab and press <b>F5</b> to refresh it (needed once after installing or updating the extension).</div>');
    }
    if (!r.ok) return show(`<div class="msg">${esc(r.reason)}</div>`);
    const fmt = s => `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`;
    let h = `<div class="k"><div><b>${r.xph.toLocaleString()}</b>XP/hr (est.)</div><div><b>${fmt(r.walk)}</b>walking</div></div>`;
    h += `<div class="m" style="margin-bottom:6px">Arrange your queue top to bottom like this (from ${esc(r.from)}):</div><ol>`;
    for (const s of r.steps) {
      const act = s.done ? 'Already set ✓' : [s.picked ? '' : `pick the ${POS[s.pick] || 'marked'} option`, s.from !== s.n ? `move from position ${s.from} to ${s.n}` : ''].filter(Boolean).join(' · ');
      h += `<li class="${s.done ? 'ok' : ''}"><span class="n">${s.n}</span><b>${esc(s.label)}</b>${s.lucky ? '<span class="tag lucky">LUCKY</span>' : ''}${s.quest ? '<span class="tag quest">QUEST</span>' : ''}
            <div class="m">${esc(s.where)}</div><div class="a">${esc(act)}</div></li>`;
    }
    h += '</ol><button id="reset">Show the panel on the game (reset its position)</button>';
    show(h);
    document.getElementById('reset').onclick = () => chrome.runtime.sendMessage({ type: 'swc-relay', tabId: tab.id, msg: { type: 'swc-reset' } }, () => window.close());
  });
});
