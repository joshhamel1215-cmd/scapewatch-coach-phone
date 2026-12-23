set -e
cd /home/claude/coach; python3 build.py >/dev/null; node --check src/content.js
python3 - <<'P'
B='/home/claude/coach/'
full=open(B+'phone/coach.full.js').read(); head=full[:full.index('// ===== shim.js')]
s=open(B+'src-shim.js').read()
out=head+''.join(f"// ===== {n} =====\n{t.rstrip()}\n\n\n" for n,t in [('shim.js',s)]+[(n,open(B+'src/'+n).read()) for n in ('worlddata.js','questdata.js','planner.js','content.js')])+"})();\n"
open(B+'phone.full.js','w').write(out)
P
npx terser phone.full.js -c -m -o phone.min.js

# 2.2: the self-updating computer build
python3 - <<'P'
import json
B='/home/claude/coach/'; v=json.load(open(B+'src/manifest.json'))['version']
open(B+'ext.full.js','w').write(f"(function(){{\n'use strict';\nif (document.getElementById('sw-coach-host')) return;\nconst SWC_VERSION='{v}';\n"+open(B+'ext-shim.js').read()+''.join(open(B+'src/'+n).read().rstrip()+'\n' for n in ('worlddata.js','questdata.js','planner.js','content.js'))+"})();\n")
P
mkdir -p dist; npx terser ext.full.js -c -m -o dist/coach-ext.js
python3 - <<'P'
import json,hashlib
B='/home/claude/coach/'; v=json.load(open(B+'src/manifest.json'))['version']
json.dump({'v':v,'shell':1,'sha':hashlib.sha256(open(B+'dist/coach-ext.js','rb').read()).hexdigest()},open(B+'dist/version.json','w'))
P
