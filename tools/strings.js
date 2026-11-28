// Lists every translatable source string: node tools/strings.js
const fs = require('fs'); const path = require('path');
require('../src/core.js'); const C = globalThis.VisitPlan.core;
const src = fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8');
const out = new Set(); const re = /\btr\((['"])((?:\\.|(?!\1).)*)\1/g; let m;
while ((m = re.exec(src))) { out.add(Function('return ' + m[1] + m[2] + m[1])()); }
const tabs = /var TABS = (\[\[.*?\]\]);/.exec(src); Function('return ' + tabs[1])().forEach(t => out.add(t[1]));
[2026, 2027].forEach(y => ['DE', 'AT', 'CH'].forEach(c => C.REGIONS[c].forEach(r => C.holidaysFor(y, { country: c, region: r[0], holidayOverrides: {} }).forEach(h => out.add(h.name)))));
C.PASTELS.forEach(p => out.add(p[0]));
module.exports = [...out];
if (require.main === module) { console.log(module.exports.join('\n')); }
