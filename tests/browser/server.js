// SPDX-License-Identifier: AGPL-3.0-or-later
// Real-browser check of VisitPlan against an in-memory stand-in for Nextcloud (config API, log API, CalDAV).
// Optional: needs Playwright and Chrome, which are not dependencies of the app. See README.md in this folder.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const REPO = path.join(__dirname, '..', '..'), OUT = process.env.VP_SHOTS || require('os').tmpdir();
require(path.join(REPO, 'src/core.js')); const C = globalThis.VisitPlan.core; C.setOptions({ zone: 'Europe/Berlin' });
const CAL = '/remote.php/dav/calendars/anna/cal1/';
const types = [{ id: 't1', code: 'GYN', name: 'Gyn', color: '#98FB98', duration: 15, paid: false }, { id: 't2', code: 'SELF', name: 'Selbstzahler', color: '#ADD8E6', duration: 25, paid: true }, { id: 't3', code: 'AKUT', name: 'Akut', color: '#FFB6C1', duration: 15, paid: false }];
let cfg = { settings: { country: 'DE', region: 'SN', tz: 'Europe/Berlin', cancelPrefix: 'ABSAGEN', holidayOverrides: {}, closedDays: [] }, types,
	practitioners: [{ id: 'p1', name: 'Dr. Erika Muster', calMode: 'fixed', fixedCal: 'anna/cal1', calendars: {}, colors: {} }], patterns: [{ id: 'pat1', practitionerId: 'p1', name: 'Standard week', blocks: [], cycle: 1 }], vacations: [], reductions: [] };
let rev = 1, payload = JSON.stringify(cfg), log = [], etag = 0; const events = {};
function seed(date, from, n, t) { for (let i = 0; i < n; i++) { const a = from + i * t.duration, uid = 'vp-seed-' + date + '-' + a;
	events[CAL + uid + '.ics'] = { etag: '"' + (++etag) + '"', ics: C.buildIcs({ uid, kind: 'slot', practId: 'p1', typeCode: t.code, colorHex: t.color, paid: t.paid, state: 'free', start: C.zonedToUtc(date, a, 'Europe/Berlin'), end: C.zonedToUtc(date, a + t.duration, 'Europe/Berlin') }, 'ABSAGEN') }; } }
seed('2027-01-04', 480, 16, types[0]); seed('2027-01-06', 480, 11, types[0]); seed('2027-01-06', 645, 4, types[1]); seed('2027-01-08', 495, 8, types[2]);
const xml = (s) => ({ status: 207, contentType: 'application/xml; charset=utf-8', body: '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/" xmlns:o="http://owncloud.org/ns">' + s + '</d:multistatus>' });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function handle(route) {
	const rq = route.request(), u = new URL(rq.url()), m = rq.method(), p = decodeURIComponent(u.pathname);
	if (p === '/') { return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/css/style.css"><script>window.OC={requestToken:"t",generateUrl:function(p){return "/index.php"+p;},getRootPath:function(){return "";}};window.t=function(a,s,v){return s.replace(/\\{(\\w+)\\}/g,function(m,k){return v&&k in v?v[k]:m;});};</script></head><body><div id="app-content" class="visitplan-content"><div id="visitplan-root"></div></div><script src="/js/visitplan.js"></script></body></html>' }); }
	if (p === '/css/style.css' || p === '/js/visitplan.js') { return route.fulfill({ contentType: p.endsWith('css') ? 'text/css' : 'application/javascript', body: fs.readFileSync(path.join(REPO, p)) }); }
	if (p.endsWith('/api/config')) {
		if (m === 'GET') { return route.fulfill({ json: { rev, payload, uid: 'anna' } }); }
		const b = JSON.parse(rq.postData()); if (b.rev !== rev) { return route.fulfill({ status: 409, json: {} }); } payload = b.payload; rev++; return route.fulfill({ json: { rev } });
	}
	if (p.includes('/api/log')) { if (m === 'GET') { return route.fulfill({ json: { entries: log } }); } if (p.endsWith('/undone')) { return route.fulfill({ json: {} }); } const b = JSON.parse(rq.postData() || '{}'); log.unshift(Object.assign({ id: 'l' + log.length, user: 'anna', time: Date.now() / 1000 }, b)); return route.fulfill({ json: { entries: log } }); }
	if (m === 'PROPFIND') { return route.fulfill(xml('<d:response><d:href>' + CAL + '</d:href><d:propstat><d:prop><d:displayname>Sprechzeiten</d:displayname><d:resourcetype><d:collection/><c:calendar/></d:resourcetype><a:calendar-color>#98FB98</a:calendar-color><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set><d:current-user-privilege-set><d:privilege><d:write/></d:privilege></d:current-user-privilege-set><o:owner-principal>principals/users/anna</o:owner-principal></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>')); }
	if (m === 'REPORT') {
		const body = rq.postData() || '', mm = /time-range start="(\d{8}T\d{6}Z)" end="(\d{8}T\d{6}Z)"/.exec(body), ts = (s) => Date.UTC(+s.substr(0, 4), +s.substr(4, 2) - 1, +s.substr(6, 2), +s.substr(9, 2), +s.substr(11, 2), +s.substr(13, 2));
		const a = ts(mm[1]), b = ts(mm[2]);
		return route.fulfill(xml(Object.keys(events).filter(h => { const o = C.eventToObj(C.parseIcs(events[h].ics)[0], 'Europe/Berlin'); if (!o) { return false; } const s = o.start ? o.start.getTime() : C.zonedToUtc(o.date, 0, 'Europe/Berlin').getTime(), e = o.end ? o.end.getTime() : C.zonedToUtc(C.addDays(o.endDate || o.date, 1), 0, 'Europe/Berlin').getTime(); return s < b && e > a; })
			.map(h => '<d:response><d:href>' + h + '</d:href><d:propstat><d:prop><d:getetag>' + esc(events[h].etag) + '</d:getetag><c:calendar-data>' + esc(events[h].ics) + '</c:calendar-data></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>').join('')));
	}
	if (m === 'PUT') { const im = rq.headers()['if-match']; if (im && (!events[p] || events[p].etag !== im)) { return route.fulfill({ status: 412, body: '' }); } const isNew = !events[p]; events[p] = { etag: '"' + (++etag) + '"', ics: rq.postData() }; return route.fulfill({ status: isNew ? 201 : 204, body: '' }); }
	if (m === 'DELETE') { delete events[p]; return route.fulfill({ status: 204, body: '' }); }
	return route.fulfill({ status: 404, body: 'not found: ' + m + ' ' + p });
}
const slots = () => Object.values(events).map(e => C.eventToObj(C.parseIcs(e.ics)[0], 'Europe/Berlin')).filter(o => o && o.kind === 'slot');
module.exports = { handle, slots, events, C, launch: async () => { const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, channel: process.env.CHROME ? undefined : 'chrome', args: ['--no-sandbox'] }); const page = await browser.newPage({ viewport: { width: 1500, height: 1700 } });
	page.on('pageerror', e => console.log('PAGE ERROR:', e.message)); page.on('console', m => { if (m.type() === 'error') { console.log('CONSOLE:', m.text()); } });
	await page.route('**/*', handle); await page.goto('http://vp.test/'); await page.waitForSelector('text=Weekly pattern'); return { browser, page }; }, cfg: () => JSON.parse(payload), log: () => log, OUT };
