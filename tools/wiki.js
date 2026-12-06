// Turns docs/wiki/de into pages for Nextcloud Collectives, with links that Collectives can open.
// Used by: node tools/build.js --wiki <address of the collective> [--parent <title of the page above>]
//
// Collectives opens a page from the address /apps/collectives/<collective>/<title>/<title>…, where each
// title is the page title, that is the file name without ".md". A link to "Page.md" relative to the
// current page does not work there: the ".md" is compared with the title, and on the start page the
// address has no trailing slash, so a relative link leaves the collective. So every link to another
// wiki page is written as an absolute address of that page, built from the collective's address.
const fs = require('fs'); const path = require('path');

/** Splits the address of the collective into the part up to /apps/collectives and the collective itself. */
function parseCollective(url) {
	const u = new URL(url), m = u.pathname.match(/^(.*?\/apps\/collectives)\/([^/]+)/);
	if (!m) { throw new Error('not the address of a collective (…/apps/collectives/<name>): ' + url); }
	return { base: m[1], collective: m[2] };
}

/** The address of a page; title '' is the start page (of the collective, or of the parent page). */
function pageHref(target, title) {
	const parts = (target.parent ? [target.parent] : []).concat(title ? [title] : []);
	return target.base + '/' + target.collective + parts.map(p => '/' + encodeURIComponent(p)).join('');
}

/** Rewrites the links of one page; links to files that are not wiki pages stay as they are. */
function convertLinks(md, target, titles) {
	return md.replace(/\]\(([^)\s]+\.md)(#[^)\s]*)?\)/g, (all, file, hash) => {
		if (/^[a-z]+:|^\//i.test(file)) { return all; }
		const name = decodeURIComponent(path.basename(file)).replace(/\.md$/, '');
		if (/^readme$/i.test(name)) { return '](' + pageHref(target, '') + (hash || '') + ')'; }
		if (!titles.includes(name)) { throw new Error('link to a page that does not exist: ' + file); }
		return '](' + pageHref(target, name) + (hash || '') + ')';
	});
}

/** Writes all pages to outDir; with a parent page they go into a folder of that name. */
function exportWiki(srcDir, outDir, target) {
	const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.md')), titles = files.map(f => f.replace(/\.md$/, ''));
	const dir = target.parent ? path.join(outDir, target.parent) : outDir;
	fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
	files.forEach(f => fs.writeFileSync(path.join(dir, f), convertLinks(fs.readFileSync(path.join(srcDir, f), 'utf8'), target, titles)));
	return files;
}

module.exports = { parseCollective, pageHref, convertLinks, exportWiki };
