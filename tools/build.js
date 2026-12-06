// Builds js/visitplan.js and the l10n files: node tools/build.js
// The user manual for Nextcloud Collectives (docs/wiki/de with links Collectives can open):
//   node tools/build.js --wiki https://cloud.example.org/apps/collectives/VisitPlan-5 [--parent "Title of the page above"]
const fs = require('fs'); const path = require('path'); const r = (p) => path.join(__dirname, '..', p);
const strings = require('./strings.js'); const de = JSON.parse(fs.readFileSync(r('tools/de.json'), 'utf8'));
const missing = strings.filter(s => !(s in de)); const unused = Object.keys(de).filter(k => !strings.includes(k));
if (missing.length || unused.length) { console.error('missing:', missing, '\nunused:', unused); process.exit(1); }
strings.forEach(s => { const a = (s.match(/\{\w+\}/g) || []).sort().join(), b = (de[s].match(/\{\w+\}/g) || []).sort().join(); if (a !== b) { console.error('placeholder mismatch:', s); process.exit(1); } });
const plural = 'nplurals=2; plural=(n != 1);';
['de', 'de_DE'].forEach(l => {
	fs.writeFileSync(r('l10n/' + l + '.json'), JSON.stringify({ translations: de, pluralForm: plural }, null, 1) + '\n');
	fs.writeFileSync(r('l10n/' + l + '.js'), 'OC.L10N.register(\n    "visitplan",\n    ' + JSON.stringify(de, null, 1) + ',\n"' + plural + '");\n');
});
const banner = '/* VisitPlan – generated from src/core.js, src/dav.js, src/ui.js by tools/build.js. Edit the sources, not this file. SPDX-License-Identifier: AGPL-3.0-or-later */\n';
fs.writeFileSync(r('js/visitplan.js'), banner + ['core', 'dav', 'ui'].map(f => fs.readFileSync(r('src/' + f + '.js'), 'utf8')).join('\n'));
console.log('built: js/visitplan.js, l10n/de*.{js,json} (' + strings.length + ' strings)');
const wi = process.argv.indexOf('--wiki');
if (wi > 0) {
	const W = require('./wiki.js'), pi = process.argv.indexOf('--parent'), out = r('build/wiki-collectives');
	const target = Object.assign(W.parseCollective(process.argv[wi + 1] || ''), { parent: pi > 0 ? process.argv[pi + 1] : '' });
	const files = W.exportWiki(r('docs/wiki/de'), out, target);
	console.log('wiki: ' + files.length + ' pages in build/wiki-collectives, links to ' + W.pageHref(target, '') + '/…');
}
