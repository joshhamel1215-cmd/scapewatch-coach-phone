# Scapewatch Coach — phone build

Read-only queue planner for Scapewatch, run as a bookmarklet in phone Chrome on play.scapewatch.com.
It never clicks, types or sends anything to the game.

- `coach.js` — minified build the bookmark loads
- `coach.full.js` — readable build (shim + map data + quests + planner + Coach)

Bookmark URL:

```
javascript:void(fetch('https://raw.githubusercontent.com/joshhamel1215-cmd/scapewatch-coach-phone/main/coach.js?t='+Date.now()).then(r=>r.text()).then(t=>{var s=document.createElement('script');s.textContent=t;document.documentElement.appendChild(s)}).catch(e=>alert('Coach failed to load: '+e)))
```

Open the game, type the bookmark's name in the address bar and tap it.
