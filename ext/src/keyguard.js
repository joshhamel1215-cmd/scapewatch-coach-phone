// Loads before the game. While you're typing in a Scapewatch Coach box, it stops those keys from reaching the
// game's hotkeys (numbers open game menus). It never touches keys when you're not typing in the Coach.
(function () {
  'use strict';
  const typing = e => {
    const h = e.target;
    if (!h || h.id !== 'sw-coach-host' || !h.shadowRoot) return false;
    const a = h.shadowRoot.activeElement;
    return !!a && /INPUT|SELECT|TEXTAREA/.test(a.tagName);
  };
  ['keydown', 'keyup', 'keypress'].forEach(t => window.addEventListener(t, e => { if (typing(e)) e.stopImmediatePropagation(); }, true));
})();
