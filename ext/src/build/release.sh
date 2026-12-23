#!/bin/bash
# Builds ext/coach-ext.js + ext/version.json from ext/src (version comes from manifest.json). TERSER=path to terser.
set -e; cd "$(dirname "$0")/../.."
python3 - <<'P'
import json
v=json.load(open('src/manifest.json'))['version']
open('/tmp/ext.full.js','w').write(f"(function(){{\n'use strict';\nif (document.getElementById('sw-coach-host')) return;\nconst SWC_VERSION='{v}';\n"+open('src/build/ext-shim.js').read()+''.join(open('src/'+n).read().rstrip()+'\n' for n in ('worlddata.js','questdata.js','planner.js','content.js'))+"})();\n")
P
${TERSER:-npx terser} /tmp/ext.full.js -c -m -o coach-ext.js
python3 - <<'P'
import json,hashlib
v=json.load(open('src/manifest.json'))['version']; shell=json.load(open('version.json'))['shell']
json.dump({'v':v,'shell':shell,'sha':hashlib.sha256(open('coach-ext.js','rb').read()).hexdigest()},open('version.json','w'))
P
