  // ---------- 2.2: automatic updates (the background page does the work, this only shows it) ----------
  let up = null, upNew = '';
  const PHONE = /-phone$/.test(chrome.runtime.getManifest().version);
  function askUpdates(check) { if (PHONE) return; try { chrome.runtime.sendMessage({ type: 'swc-upstate', check }, r => { void (chrome.runtime && chrome.runtime.lastError); up = r || null; if (check) flash(upNew ? 'Version ' + upNew + ' is ready. Refresh the game (F5) to use it.' : 'You have the newest version.'); if (cfg.tab === 'log') render(true); }); } catch (e) { /* ignore */ } }
  function updatesHtml() {
    const v = chrome.runtime.getManifest().version, f = (up && up.feed) || {};
    if (PHONE) return `<div class="sec">Updates</div><div class="m">Version ${esc(v.replace('-phone', ''))}. The bookmark always loads the newest phone version.</div>`;
    if (!up) return `<div class="sec">Updates</div><div class="m">Version ${esc(v)}.</div>`;
    let h = `<div class="sec">Updates</div><div class="m">Version ${esc(v)}. ${up.on ? 'New versions install themselves when you refresh the game.' : ''}</div>`;
    if (!up.on) h += '<div class="status todo" style="font-weight:500">Automatic updates are off. Open chrome://extensions, press Details on Scapewatch Coach, turn on "Allow User Scripts", then refresh the game.</div>';
    if (upNew) h += `<div class="m"><b>Version ${esc(upNew)} is ready.</b> Refresh the game (F5) to use it.</div>`;
    if (f.install) h += '<div class="m">The next version needs one more manual install.</div>';
    if (up.bad) h += `<div class="m">Version ${esc(up.bad)} didn't start here, so the last working one is running.</div>`;
    if (f.err) h += `<div class="m">Last check didn't work: ${esc(f.err)}. It tries again by itself.</div>`;
    return h + (up.on ? '<button class="btn" id="upNow" style="margin-top:4px">Check now</button>' : '');
  }

