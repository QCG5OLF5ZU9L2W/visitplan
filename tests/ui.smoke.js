// End-to-end smoke test of the interface against an in-memory calendar: node tests/ui.smoke.js
// Uses a minimal fake DOM, so it checks the logic and that nothing throws, not the look.
const assert = require('assert');
function Text(t) { this.nodeType = 3; this._t = t; }
Object.defineProperty(Text.prototype, 'textContent', { get() { return this._t; } });
function El(tag) { this.nodeType = 1; this.tagName = tag; this.attrs = {}; this.listeners = {}; this.children = []; this.style = { cssText: '' }; this.className = ''; this.value = ''; this.checked = false; this.disabled = false; }
El.prototype = {
	setAttribute(k, v) { this.attrs[k] = v; if (k === 'id') { this.id = v; } }, addEventListener(k, f) { (this.listeners[k] = this.listeners[k] || []).push(f); },
	appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, removeChild(c) { this.children = this.children.filter(x => x !== c); return c; }, focus() {}, getBoundingClientRect() { const d = +(this.attrs['data-day'] || 1); return { top: 100, left: (d - 1) * 100, right: d * 100 }; },
	get classList() { const self = this; return { contains: (c) => self.className.split(/\s+/).includes(c) }; },
	get firstElementChild() { return this.children.find(c => c.nodeType === 1) || null; },
	get textContent() { return this.children.map(c => c.textContent).join(''); }, set textContent(v) { this.children = v ? [new Text(String(v))] : []; },
};
const rootEl = new El('div'); rootEl.id = 'visitplan-root';
function walk(n, f) { if (n.nodeType !== 1) { return; } f(n); n.children.forEach(c => walk(c, f)); }
function all(pred) { const out = []; walk(rootEl, n => { if (pred(n)) { out.push(n); } }); return out; }
globalThis.document = { readyState: 'complete', documentElement: { lang: 'de' }, createElement: (t) => new El(t), createTextNode: (t) => new Text(t), getElementById: (id) => all(n => n.id === id)[0] || null, addEventListener() {} };
globalThis.confirm = () => true;
let stored = { rev: 0, payload: '' };
globalThis.OC = { requestToken: 'tok', generateUrl: (u) => '/index.php' + u };
let logEntries = [];
globalThis.fetch = async (url, o) => {
	if (url.includes('/api/log')) {
		if (o.method === 'GET') { return { status: 200, json: async () => ({ entries: JSON.parse(JSON.stringify(logEntries)) }) }; }
		const m = /\/api\/log\/([^/]+)\/undone$/.exec(url);
		if (m) { const e = logEntries.find(x => x.id === m[1]); if (!e) { return { status: 404, json: async () => ({}) }; } e.undo = null; e.undone = true; return { status: 200, json: async () => ({ ok: true }) }; }
		const d = JSON.parse(JSON.parse(o.body).entry); const item = { id: 'L' + (logEntries.length + 1), at: 1795870000 + logEntries.length, user: 'anna', action: d.action, info: d.info, undo: d.undo, undone: false };
		logEntries.unshift(item); return { status: 200, json: async () => ({ id: item.id }) };
	}
	if (o.method === 'GET') { return { status: 200, json: async () => ({ rev: stored.rev, payload: stored.payload, uid: 'anna' }) }; }
	const b = JSON.parse(o.body); if (b.rev !== stored.rev) { return { status: 409, json: async () => ({}) }; }
	JSON.parse(b.payload); stored = { rev: stored.rev + 1, payload: b.payload }; return { status: 200, json: async () => ({ rev: stored.rev }) };
};
require('../src/core.js'); require('../src/dav.js');
const VP = globalThis.VisitPlan, C = VP.core, D = VP.dav;
// in-memory calendar server
const cals = [{ href: '/dav/calendars/anna/personal/', uri: 'personal', displayname: 'Persönlich', color: '#0082c9', writable: true, owner: 'anna', shared: false, key: 'anna/personal' }];
const events = {}; let etag = 0, writes = 0;
D.init = () => {}; D.listCalendars = async (comp) => cals.filter(c => (c.comp || 'VEVENT') === (typeof comp === 'string' ? comp : 'VEVENT'));
D.makeCalendar = async (uri, name, color, comp) => { cals.push({ href: '/dav/calendars/anna/' + uri + '/', uri, displayname: name, color: '#BCD6F5', writable: true, owner: 'anna', shared: false, key: 'anna/' + uri, comp: comp || 'VEVENT' }); return true; };
D.queryTodos = async (href) => Object.keys(events).filter(h => h.startsWith(href)).map(h => ({ href: h, etag: events[h].etag, ics: events[h].ics }));
D.query = async (calHref, start, end) => Object.keys(events).filter(h => h.startsWith(calHref)).map(h => ({ href: h, etag: events[h].etag, ics: events[h].ics })).filter(r => {
	const v = C.parseIcs(r.ics)[0], o = C.eventToObj(v, 'Europe/Berlin'); if (!o) { return true; }
	const s = o.kind === 'slot' ? o.start : C.zonedToUtc(o.date, 0, 'Europe/Berlin'), e = o.kind === 'slot' ? o.end : C.zonedToUtc(C.addDays(o.endDate, 1), 0, 'Europe/Berlin');
	return s < end && e > start;
});
// Nextcloud refuses with HTTP 415 a component in which a property that may occur once occurs twice
const ONCE = ['UID', 'DTSTAMP', 'CREATED', 'LAST-MODIFIED', 'DTSTART', 'DTEND', 'DUE', 'DURATION', 'SUMMARY', 'DESCRIPTION', 'LOCATION', 'STATUS', 'PRIORITY', 'PERCENT-COMPLETE', 'COMPLETED', 'TRANSP', 'CLASS', 'SEQUENCE'];
const validIcs = (ics) => { const stack = [{}]; ics.replace(/\r\n[ \t]/g, '').split(/\r\n/).forEach(l => { if (/^BEGIN:/.test(l)) { stack.push({}); return; } if (/^END:/.test(l)) { stack.pop(); return; } const seen = stack[stack.length - 1], n = (/^([A-Z-]+)[;:]/.exec(l) || [])[1]; if (n && ONCE.includes(n)) { assert.ok(!seen[n], 'HTTP 415: ' + n + ' twice'); seen[n] = 1; } }); };
D.createEvent = async (calHref, uid, ics) => { validIcs(ics); const h = calHref + uid + '.ics'; assert.ok(!events[h], 'duplicate uid'); events[h] = { ics, etag: '"' + (++etag) + '"' }; writes++; return true; };
D.updateEvent = async (href, tag, ics) => { validIcs(ics); assert.ok(events[href], 'update of missing entry'); assert.equal(events[href].etag, tag, 'stale etag'); events[href] = { ics, etag: '"' + (++etag) + '"' }; writes++; return true; };
D.deleteEvent = async (href, tag) => { assert.ok(events[href], 'delete of missing entry'); assert.equal(events[href].etag, tag, 'stale etag'); delete events[href]; writes++; return true; };
require('../src/ui.js');

const flush = async () => { for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 0)); } };
const fire = (n, type) => (n.listeners[type] || []).forEach(f => f({ target: n }));
const fire2 = (n, type, ev) => (n.listeners[type] || []).forEach(f => f(ev));
const btn = (label, nth) => { const b = all(n => n.tagName === 'button' && n.textContent.trim() === label); assert.ok(b.length > (nth || 0), 'button not found: ' + label + ' in: ' + all(n => n.tagName === 'button').map(n => n.textContent).join(' | ')); return b[nth || 0]; };
const click = async (label, nth) => { const b = btn(label, nth); assert.ok(!b.disabled, 'button disabled: ' + label); fire(b, 'click'); await flush(); };
const inputsOf = (type) => all(n => n.tagName === 'input' && n.attrs.type === type);
const rollDates = () => inputsOf('date').filter(n => !n.attrs.id); // rollout from/to: the date fields without an id
const setVal = async (n, v) => { if (n.attrs.type === 'checkbox') { n.checked = v; } else { n.value = v; } fire(n, 'change'); await flush(); };
const noteText = () => { const n = document.getElementById('vp-note'); return n ? n.textContent : ''; };
const noError = () => { const n = document.getElementById('vp-note'); assert.ok(!n || !/vp-note-error/.test(n.className), 'error shown: ' + noteText()); };
const slotsIn = () => Object.values(events).map(e => C.eventToObj(C.parseIcs(e.ics)[0], 'Europe/Berlin')).filter(Boolean);
const count = (f) => slotsIn().filter(f).length;

(async () => {
	await flush();
	assert.ok(rootEl.textContent.includes('Add a practitioner first.'), 'start screen');
	// practitioner
	await click('Practitioners'); await click('Add practitioner');
	await setVal(inputsOf('text')[0], 'Dr. Müller'); await click('Save'); noError();
	// settings: NW, close both bridge days of 2027
	await click('Settings'); await click('2027 ›');
	assert.ok(rootEl.textContent.includes('Public holidays and closed days 2027'));
	const cfg0 = JSON.parse(stored.payload); assert.equal(cfg0.practitioners[0].name, 'Dr. Müller');
	const bridgeBoxes = all(n => n.tagName === 'input' && n.attrs.type === 'checkbox' && n.attrs['aria-label'] === 'Closed'); assert.equal(bridgeBoxes.length, 2);
	await setVal(bridgeBoxes[0], true); await setVal(all(n => n.tagName === 'input' && n.attrs.type === 'checkbox' && n.attrs['aria-label'] === 'Closed')[1], true);
	await click('Save'); noError(); assert.deepEqual(JSON.parse(stored.payload).settings.closedDays.map(c => c.date).sort(), ['2027-05-07', '2027-05-28']);
	// weekly pattern as in the mockup
	await click('Weekly pattern'); await click('New pattern');
	const types = JSON.parse(stored.payload).types, tid = (c) => types.find(t => t.code === c).id;
	const blocks = [[1, '08:00', '12:00', 'KG'], [1, '14:00', '17:00', 'MT'], [2, '08:00', '12:00', 'KG'], [2, '13:00', '16:00', 'EB'], [3, '08:00', '12:00', 'MT'], [4, '08:00', '12:00', 'KG'], [4, '14:00', '18:00', 'KG'], [5, '08:00', '12:00', 'KG']];
	for (let i = 0; i < blocks.length; i++) {
		await click('Add block');
		const row = all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')))[i];
		const sel = []; walk(row, n => { if (n.tagName === 'select') { sel.push(n); } }); const tm = []; walk(row, n => { if (n.tagName === 'input') { tm.push(n); } });
		sel[0].value = String(blocks[i][0]); fire(sel[0], 'change'); await flush();
		const row2 = all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')))[i]; const s2 = [], t2 = []; walk(row2, n => { if (n.tagName === 'select') { s2.push(n); } if (n.tagName === 'input') { t2.push(n); } });
		t2[0].value = blocks[i][1]; fire(t2[0], 'change'); await flush();
		const r3 = all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')))[i]; const s3 = [], t3 = []; walk(r3, n => { if (n.tagName === 'select') { s3.push(n); } if (n.tagName === 'input') { t3.push(n); } });
		t3[1].value = blocks[i][2]; fire(t3[1], 'change'); await flush();
		const r4 = all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')))[i]; const s4 = []; walk(r4, n => { if (n.tagName === 'select') { s4.push(n); } });
		s4[1].value = tid(blocks[i][3]); fire(s4[1], 'change'); await flush();
	}
	await click('Save pattern'); noError(); assert.equal(JSON.parse(stored.payload).patterns[0].blocks.length, 8);
	// vacation first (no slots yet), then roll out April to June 2027
	await click('Vacation');
	let sels = all(n => n.tagName === 'select'); sels[0].value = JSON.parse(stored.payload).practitioners[0].id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], '2027-06-14'); await setVal(inputsOf('date')[1], '2027-06-18');
	await click('Check affected slots'); noError(); await click('Save vacation'); noError();
	assert.equal(count(e => e.kind === 'vacation'), 1); assert.equal(JSON.parse(stored.payload).vacations.length, 1);
	await click('Weekly pattern');
	await setVal(inputsOf('date')[0], '2027-04-01'); await setVal(inputsOf('date')[1], '2027-06-30');
	await click('Preview'); noError();
	assert.ok(rootEl.textContent.includes('834slots will be created'), 'preview shows 834: ' + noteText());
	let sawBar = false; const origCreate = D.createEvent; D.createEvent = async (...a) => { const bar = all(n => n.attrs.role === 'progressbar')[0]; if (bar && bar.attrs['aria-valuenow'] != null && /Writing calendar entries \d+ \/ 839/.test(document.getElementById('vp-progress').textContent)) { sawBar = true; } return origCreate(...a); };
	await click('Roll out now'); noError(); D.createEvent = origCreate; assert.ok(sawBar, 'progress bar with count shown while writing'); assert.ok(/vp-hidden/.test(document.getElementById('vp-progress').className), 'progress hidden afterwards');
	assert.equal(count(e => e.kind === 'slot'), 834); assert.equal(count(e => e.kind === 'holiday'), 3); assert.equal(count(e => e.kind === 'closed'), 2);
	assert.equal(cals.filter(c => (c.comp || 'VEVENT') === 'VEVENT').length, 2, 'one year calendar created'); assert.ok(cals[1].displayname.includes('Dr. Müller 2027'));
	assert.equal(cals.filter(c => c.comp === 'VTODO').length, 1, 'the one waiting list is created with the first rollout'); assert.equal(cals[2].displayname, 'Waiting list');
	assert.equal(JSON.parse(stored.payload).waitlist, cals[2].key, 'and noted in the planning data');
	// rolling out again creates nothing new
	// from 0.5.38 a rollout replaces the free slots of the period unless the box is unticked, so that a changed pattern does not lie on top of the old one
	assert.equal(inputsOf('checkbox')[0].checked, true, 'replacing is the default');
	await click('Preview'); assert.ok(rootEl.textContent.includes('834free slots will be replaced'), 'default: free slots are replaced'); assert.ok(!document.getElementById('vp-stale'));
	await setVal(inputsOf('checkbox')[0], false);
	await click('Preview'); assert.ok(rootEl.textContent.includes('0slots will be created')); assert.ok(btn('Roll out now').disabled);
	// book two slots on Thu 2027-05-13, mark one via a later vacation
	await click('Slots');
	await setVal(inputsOf('date')[0], '2027-05-10'); await setVal(inputsOf('date')[1], '2027-05-14'); await click('Show slots'); noError();
	assert.ok(rootEl.textContent.includes('77 slots shown, 77 of them free.'));
	await click('Book', 0); await setVal(inputsOf('text')[0], 'Muster'); await setVal(inputsOf('text')[1], 'Erika'); await setVal(inputsOf('email')[0], 'erika@example.org');
	await setVal(inputsOf('checkbox').pop(), true); await click('Save'); assert.ok(/phone number/.test(noteText()), 'SMS needs a phone number'); await setVal(inputsOf('tel')[0], '0151 5550101'); await click('Save'); noError();
	assert.ok(Object.values(events).some(e => /DESCRIPTION:Name: Muster\\nVorname: Erika\\nE-Mail: erika@example.org\\nTelefon: 0151 5550101\\nSMS-Erinnerung: ja\\nAnmerkung: /.test(e.ics.replace(/\r\n /g, ''))), 'template filled in the entry');
	await click('Book', 0); await setVal(inputsOf('text')[0], 'Beispiel'); await setVal(inputsOf('text')[1], 'Max'); await click('Save'); assert.equal(noteText(), 'Please fill in: Phone.', 'the phone is required to book'); await setVal(inputsOf('tel')[0], '0151 5550102'); await click('Save'); noError();
	// a third slot is filled in directly in the calendar app, then cleared again: the list follows both times
	const freeHref = Object.keys(events).find(h => /X-VISITPLAN-STATE:free/.test(events[h].ics) && /DTSTART[^:\r\n]*:20270510T/.test(events[h].ics));
	events[freeHref] = { etag: '"ext1"', ics: events[freeHref].ics.replace(/\r\n /g, '').replace('Name: \\nVorname: ', 'Name: Probe\\nVorname: Jana') };
	await click('Show slots'); noError(); assert.equal(count(e => e.kind === 'slot' && e.state === 'booked'), 3); assert.ok(/SUMMARY:KG: Jana Probe\r\n/.test(events[freeHref].ics.replace(/\r\n /g, '')), 'title synced'); assert.ok(/X-VISITPLAN-STATE:booked/.test(events[freeHref].ics));
	events[freeHref] = { etag: '"ext2"', ics: events[freeHref].ics.replace(/\r\n /g, '').replace('Name: Probe\\nVorname: Jana', 'Name: \\nVorname: ') };
	await click('Show slots'); noError(); assert.ok(/X-VISITPLAN-STATE:free/.test(events[freeHref].ics)); assert.ok(/SUMMARY:KG\r\n/.test(events[freeHref].ics));
	assert.equal(count(e => e.kind === 'slot' && e.state === 'booked'), 2); assert.ok(rootEl.textContent.includes('0151 5550102'), 'the required phone is shown');
	// vacation over booked slots
	await click('Vacation');
	sels = all(n => n.tagName === 'select'); sels[0].value = JSON.parse(stored.payload).practitioners[0].id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], '2027-05-10'); await setVal(inputsOf('date')[1], '2027-05-14'); await click('Check affected slots'); noError();
	assert.ok(rootEl.textContent.includes('75free slots will be shown as dropped')); assert.ok(rootEl.textContent.includes('2booked slots are affected'));
	await click('Save vacation'); noError();
	// nothing is deleted: the free slots stay as dropped, the booked ones are marked, each with the reason and its own look
	assert.equal(count(e => e.kind === 'slot'), 834); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 75); assert.equal(count(e => e.kind === 'slot' && e.state === 'cancel'), 2);
	const dropped = Object.values(events).find(e => /X-VISITPLAN-STATE:off/.test(e.ics)).ics.replace(/\r\n /g, '');
	assert.ok(/SUMMARY:ENTF\u00C4LLT \u00B7 (KG|MT|EB)\r\n/.test(dropped), 'dropped slot has its prefix'); assert.ok(/\r\nCOLOR:lightgray\r\n/.test(dropped)); assert.ok(/\r\nTRANSP:TRANSPARENT\r\n/.test(dropped));
	assert.ok(/Grund: Vacation .*entered on .* by anna/.test(dropped), 'reason in the description'); assert.ok(/X-VISITPLAN-OFFREF:/.test(dropped)); assert.ok(/X-VISITPLAN-COLOR:#/.test(dropped), 'type colour kept for the way back');
	const cancelled = Object.values(events).find(e => /X-VISITPLAN-STATE:cancel/.test(e.ics)); assert.ok(/SUMMARY:ABSAGEN · KG: (Erika Muster|Max Beispiel)\r\n/.test(cancelled.ics.replace(/\r\n /g, ''))); assert.ok(/\r\nCOLOR:lightsalmon\r\n/.test(cancelled.ics));
	// new rollout leaves the vacation week out and keeps the two marked slots
	await click('Weekly pattern'); await click('Preview'); assert.ok(rootEl.textContent.includes('0slots will be created'), 'vacation week stays empty');
	assert.ok(rootEl.textContent.includes('2booked slots in this period'), 'booked slots counted in the preview'); assert.ok(rootEl.textContent.includes('Booked slots in this period (2)')); assert.ok(rootEl.textContent.includes('Erika Muster') && rootEl.textContent.includes('Max Beispiel'), 'booked slots listed with names');
	// delete the vacation: the dropped slots are free again, the marked ones booked again
	await click('Vacation'); await click('Delete', 1); noError();
	assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 0); assert.equal(count(e => e.kind === 'slot' && e.state === 'cancel'), 0); assert.equal(count(e => e.kind === 'slot' && e.state === 'booked'), 2); assert.equal(count(e => e.kind === 'slot'), 834);
	assert.ok(rootEl.textContent.includes('Vacation deleted. 77 slots take place again.')); assert.ok(!Object.values(events).some(e => /Grund:|X-VISITPLAN-REASON|X-VISITPLAN-OFFREF/.test(e.ics)), 'reason gone');
	// for the steps below: the free slots of that week are removed by hand, so that a rollout has something to create
	Object.keys(events).forEach(h => { const o = C.eventToObj(C.parseIcs(events[h].ics)[0], 'Europe/Berlin'); if (o && o.kind === 'slot' && o.state === 'free' && o.date >= '2027-05-10' && o.date <= '2027-05-14') { delete events[h]; } });
	await click('Weekly pattern'); await click('Preview'); assert.ok(rootEl.textContent.includes('75slots will be created')); await click('Roll out now'); noError();
	assert.equal(count(e => e.kind === 'slot'), 834);
	// log and undo of the last rollout (75 slots re-created)
	await click('Log'); assert.ok(rootEl.textContent.includes('Rolled out "Standard week" for Dr. Müller'), 'log lists rollouts');
	assert.equal(logEntries[0].action, 'rollout'); assert.equal(logEntries[0].info.n, 75);
	await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), 834 - 75); assert.equal(logEntries[0].action, 'undo'); assert.ok(logEntries[1].undone);
	// change to a type of another length: week 5-9 April, MT (30 min) -> EB (60 min): Mon 6 -> 3, Wed 8 -> 4
	await click('Slots'); await setVal(inputsOf('date')[0], '2027-04-05'); await setVal(inputsOf('date')[1], '2027-04-09'); await click('Show slots'); noError();
	sels = all(n => n.tagName === 'select'); sels[1].value = 'MT'; fire(sels[1], 'change'); await flush();
	sels = all(n => n.tagName === 'select'); sels[sels.length - 1].value = tid('EB'); fire(sels[sels.length - 1], 'change'); await flush();
	const before = count(e => e.kind === 'slot');
	fire(all(n => n.tagName === 'button' && /^Change \d+ free slots$/.test(n.textContent))[0], 'click'); await flush(); noError();
	assert.equal(count(e => e.kind === 'slot'), before - 14 + 7); assert.equal(count(e => e.kind === 'slot' && e.typeCode === 'EB' && e.date === '2027-04-07'), 4);
	await click('Log'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), before); assert.equal(count(e => e.typeCode === 'MT' && e.date === '2027-04-07'), 8);
	// same-length change (KG -> a new 20 minute type is not available here), so test undo of a bulk delete instead
	await click('Slots'); await click('Show slots'); sels = all(n => n.tagName === 'select'); sels[1].value = 'EB'; fire(sels[1], 'change'); await flush();
	fire(all(n => n.tagName === 'button' && /^Delete \d+ free slots$/.test(n.textContent))[0], 'click'); await flush(); noError(); assert.equal(count(e => e.kind === 'slot'), before - 3);
	await click('Log'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), before);
	// only future entries may be removed: pretend it is Wed 7 April 2027, 12:00 local time
	const realNow = Date.now; Date.now = () => Date.parse('2027-04-07T10:00:00Z');
	await click('Slots'); await click('Show slots'); sels = all(n => n.tagName === 'select'); sels[1].value = ''; fire(sels[1], 'change'); await flush();
	assert.ok(rootEl.textContent.includes('77 slots shown, 77 of them free.')); assert.ok(rootEl.textContent.includes('41 free slots lie in the past'), 'past slots reported');
	assert.equal(all(n => n.tagName === 'button' && n.textContent === 'Delete').length, 36, 'no delete button on past slots');
	fire(all(n => n.tagName === 'button' && /^Delete 36 free slots$/.test(n.textContent))[0], 'click'); await flush(); noError();
	assert.equal(count(e => e.kind === 'slot'), before - 36); assert.equal(count(e => e.kind === 'slot' && e.date >= '2027-04-05' && e.date <= '2027-04-07'), 41, 'Monday to Wednesday noon untouched');
	// replacing by rollout also leaves the past alone
	await click('Weekly pattern'); await setVal(inputsOf('date')[0], '2027-04-05'); await setVal(inputsOf('date')[1], '2027-04-09'); await setVal(inputsOf('checkbox')[0], true); await click('Preview'); noError();
	assert.ok(rootEl.textContent.includes('36slots will be created'), 'only the future part is created'); assert.ok(rootEl.textContent.includes('0free slots will be replaced')); assert.ok(rootEl.textContent.includes('41existing slots stay'));
	await setVal(inputsOf('checkbox')[0], false);
	// vacation over the same week only touches what is still ahead
	await click('Vacation'); sels = all(n => n.tagName === 'select'); sels[0].value = JSON.parse(stored.payload).practitioners[0].id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], '2027-04-05'); await setVal(inputsOf('date')[1], '2027-04-09'); await click('Check affected slots'); noError(); assert.ok(rootEl.textContent.includes('0free slots will be shown as dropped')); await click('Discard');
	await click('Log'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), before, 'bulk delete undone');
	Date.now = realNow;
	// vacation with clock times: Mon 12 April 12:00-18:00 removes the six MT slots of the afternoon only
	await click('Vacation'); sels = all(n => n.tagName === 'select'); sels[0].value = JSON.parse(stored.payload).practitioners[0].id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], '2027-04-12'); await setVal(inputsOf('date')[1], '2027-04-12'); await setVal(inputsOf('checkbox')[0], false);
	assert.equal(inputsOf('time').length, 2); await click('Check affected slots'); noError(); assert.ok(rootEl.textContent.includes('6free slots will be shown as dropped'));
	await click('Save vacation'); noError(); assert.equal(count(e => e.kind === 'slot'), before); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 6); assert.equal(count(e => e.kind === 'vacation' && e.start), 1);
	await click('Log'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), before); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 0, 'dropped slots are free again'); assert.equal(count(e => e.kind === 'vacation' && e.start), 0);
	assert.ok(!JSON.parse(stored.payload).vacations.some(v => v.allDay === false), 'timed vacation removed from the data');
	// collision with a foreign entry: Mon 5 July 2027, 08:00-09:00 local
	events['/dav/calendars/anna/' + cals[1].uri + '/foreign.ics'] = { etag: '"f"', ics: 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:foreign\r\nDTSTART:20270705T060000Z\r\nDTEND:20270705T070000Z\r\nSUMMARY:Teamsitzung\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n' };
	await click('Weekly pattern'); await setVal(inputsOf('date')[0], '2027-07-05'); await setVal(inputsOf('date')[1], '2027-07-09'); await click('Preview'); noError();
	assert.ok(rootEl.textContent.includes('74slots will be created'), 'three colliding slots left out'); assert.ok(rootEl.textContent.includes('3collisions with other entries')); assert.ok(rootEl.textContent.includes('Teamsitzung'));
	await setVal(inputsOf('checkbox')[1], false); await click('Preview'); assert.ok(rootEl.textContent.includes('77slots will be created'));
	// draw a block with the mouse: Saturday column, 09:00 to 11:00 (grid starts 06:00, 0.7 px per minute, column top at 100)
	const sat = all(n => n.attrs['data-day'] === '6')[0]; const y = (min) => 100 + (min - 360) * 0.7;
	fire2(sat, 'pointerdown', { target: sat, clientY: y(9 * 60), button: 0 }); fire2(sat, 'pointermove', { target: sat, clientY: y(10 * 60 + 4) }); fire2(sat, 'pointerup', { target: sat, clientY: y(11 * 60 + 3) }); await flush();
	const drawn = all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select'))).length; assert.equal(drawn, 9, 'block drawn');
	const lastRow = all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')))[8]; const tms = []; walk(lastRow, n => { if (n.tagName === 'input') { tms.push(n.value); } }); assert.deepEqual(tms, ['09:00', '11:00']);
	// move the drawn block: Saturday 09:00-11:00 -> Sunday 10:30-12:30, then lengthen it by 45 minutes
	const rowsNow = () => all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')));
	const vals = (row) => { const o = []; walk(row, n => { if (n.tagName === 'select' || n.tagName === 'input') { o.push(n.value); } }); return o; };
	let blk = all(n => /vp-block-move/.test(n.className)).pop();
	fire2(blk, 'pointerdown', { target: blk, clientX: 550, clientY: 300, button: 0 }); fire2(blk, 'pointermove', { target: blk, clientX: 650, clientY: 300 + 90 * 0.7 + 2 }); fire2(blk, 'pointerup', {}); await flush();
	assert.deepEqual(vals(rowsNow()[8]).slice(0, 3), ['7', '10:30', '12:30'], 'block moved to Sunday');
	blk = all(n => /vp-block-move/.test(n.className)).pop(); const grip = all(n => /vp-block-resize/.test(n.className)).pop();
	fire2(blk, 'pointerdown', { target: grip, clientX: 650, clientY: 400, button: 0 }); fire2(blk, 'pointermove', { target: grip, clientX: 650, clientY: 400 + 45 * 0.7 }); fire2(blk, 'pointerup', {}); await flush();
	assert.deepEqual(vals(rowsNow()[8]).slice(0, 3), ['7', '10:30', '13:15'], 'block lengthened');
	blk = all(n => /vp-block-move/.test(n.className)).pop(); fire2(blk, 'pointerdown', { target: blk, clientX: 650, clientY: 400, button: 0 }); fire2(blk, 'pointerup', {}); await flush();
	assert.deepEqual(vals(rowsNow()[8]).slice(0, 3), ['7', '10:30', '13:15'], 'a plain click moves nothing');
	fire(all(n => /vp-block-x/.test(n.className)).pop(), 'click'); await flush();
	assert.equal(all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select'))).length, 8, 'drawn block removed again');
	// automatic continuation: 2 weeks ahead from today
	const nSlots = count(e => e.kind === 'slot'); await setVal(inputsOf('number')[0], '2'); await click('Save pattern'); noError();
	const added = count(e => e.kind === 'slot') - nSlots; assert.ok(added > 100 && added <= 3 * 77, 'auto rollout created slots: ' + added);
	assert.equal(logEntries[0].action, 'autoRoll'); await VP.ui.autoRoll(); await flush(); assert.equal(count(e => e.kind === 'slot') - nSlots, added, 'second run adds nothing');
	// alternating weeks: cycle of two, week A keeps the eight blocks (77 slots), week B gets one block (12 slots)
	const byId = (id) => all(n => n.id === id)[0]; const blockRows = () => all(n => n.tagName === 'tr').filter(r => r.children.some(td => td.children.some(c => c.tagName === 'select')));
	assert.ok(!byId('vp-cycle-start'), 'no start date while every week is the same');
	byId('vp-cycle').value = '2'; fire(byId('vp-cycle'), 'change'); await flush(); await setVal(byId('vp-cycle-start'), '2027-08-04');
	assert.ok(rootEl.textContent.includes('Week A (8)') && rootEl.textContent.includes('Week B (0)'), 'week tabs with block counts'); assert.equal(blockRows().length, 8);
	await click('Week B (0)'); assert.equal(blockRows().length, 0, 'week B starts empty'); await click('Add block'); assert.equal(blockRows().length, 1);
	const satB = all(n => n.attrs['data-day'] === '6')[0]; fire2(satB, 'pointerdown', { target: satB, clientY: y(9 * 60), button: 0 }); fire2(satB, 'pointerup', { target: satB, clientY: y(10 * 60) }); await flush();
	assert.equal(blockRows().length, 2, 'block drawn into week B'); fire(all(n => /vp-block-x/.test(n.className)).pop(), 'click'); await flush(); assert.equal(blockRows().length, 1);
	await click('Week A (8)'); assert.equal(blockRows().length, 8, 'week A unchanged');
	await setVal(rollDates()[0], '2027-08-02'); await setVal(rollDates()[1], '2027-08-29'); await click('Preview'); noError();
	assert.ok(rootEl.textContent.includes('178slots will be created'), 'A, B, A, B = 2 x 77 + 2 x 12'); assert.ok(rootEl.textContent.includes('The period starts in Week A.'));
	await setVal(rollDates()[0], '2027-08-09'); await setVal(rollDates()[1], '2027-08-15'); await click('Preview'); assert.ok(rootEl.textContent.includes('12slots will be created')); assert.ok(rootEl.textContent.includes('The period starts in Week B.'));
	// copy week A over week B, then shorten the cycle again
	await click('Copy this week to Week B'); assert.equal(blockRows().length, 8); assert.ok(rootEl.textContent.includes('Week B (8)'));
	byId('vp-cycle').value = '1'; fire(byId('vp-cycle'), 'change'); await flush(); assert.ok(!byId('vp-cycle-start')); assert.equal(blockRows().length, 8);
	await click('Preview'); assert.ok(rootEl.textContent.includes('77slots will be created'), 'back to one week');
	// ----- 0.5.2 -----
	const objOf = (h) => C.eventToObj(C.parseIcs(events[h].ics)[0], 'Europe/Berlin', 'ABSAGEN');
	const hrefAt = (date, min) => Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.date === date && o.startMin === min; });
	const fillName = (h, name, first) => { events[h] = { etag: '"x' + (++etag) + '"', ics: events[h].ics.replace(/\r\n /g, '').replace('Name: \\nVorname: ', 'Name: ' + name + '\\nVorname: ' + first) }; };
	// click a block to select it and change its type: Monday 08:00-12:00 from KG to MT
	let monBlk = all(n => /vp-block-move/.test(n.className))[0]; fire2(monBlk, 'pointerdown', { target: monBlk, clientX: 50, clientY: 300, button: 0 }); fire2(monBlk, 'pointerup', {}); await flush();
	assert.ok(byId('vp-seltype'), 'selection bar shown'); assert.ok(rootEl.textContent.includes('Selected block: Montag 08:00'));
	byId('vp-seltype').value = tid('MT'); fire(byId('vp-seltype'), 'change'); await flush(); assert.equal(vals(blockRows()[0])[3], tid('MT'), 'type of the block changed');
	await click('Deselect'); assert.ok(!byId('vp-seltype'));
	// apply the changed pattern to the future from Mon 21 June 2027; one booked KG slot no longer fits
	fillName(hrefAt('2027-06-21', 480), 'Test', 'Tina');
	const beforeFuture = count(e => e.kind === 'slot');
	await setVal(byId('vp-future-from'), '2027-06-21'); await click('Preview for the future'); noError();
	assert.ok(rootEl.textContent.includes('109slots will be created'), 'future preview: new slots'); assert.ok(rootEl.textContent.includes('117free slots will be replaced'));
	assert.ok(rootEl.textContent.includes('1 booked slots no longer fit the pattern'), 'misfit reported'); assert.ok(rootEl.textContent.includes('Tina Test'));
	await setVal(all(n => n.tagName === 'input' && n.attrs.type === 'checkbox' && n.attrs['aria-label'] === 'Cancel appointment')[0], true);
	await click('Apply to the future now'); noError();
	assert.equal(count(e => e.kind === 'slot'), beforeFuture - 117 + 109); assert.equal(objOf(hrefAt('2027-06-21', 480)).state, 'cancel', 'misfit marked for cancellation');
	assert.equal(count(e => e.kind === 'slot' && e.date === '2027-06-28' && e.typeCode === 'MT'), 14, 'Monday is MT now'); assert.equal(logEntries[0].action, 'applyFuture');
	await click('Log'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), beforeFuture, 'future change undone'); assert.equal(objOf(hrefAt('2027-06-21', 480)).state, 'booked');
	// the real calendar week inside the weekly pattern tab
	await click('Weekly pattern'); await click('Calendar week'); await setVal(byId('vp-week-date'), '2027-06-23'); await flush();
	assert.ok(rootEl.textContent.includes('77 slots in this week, 1 of them booked.'), 'real week loaded: ' + noteText()); assert.equal(all(n => /vp-slot( |$)/.test(n.className)).length, 77);
	assert.ok(all(n => /vp-slot-booked/.test(n.className))[0].textContent.includes('KG: Tina Test'));
	// edit a free slot: Tue 22 June 08:00, make it MT, 08:00-08:30 is taken by the next slot, so shorten to 08:15, and book it
	const tue = all(n => /vp-slot( |$)/.test(n.className)).find(n => /22\.06\.2027|06\/22\/2027|22\.6\.2027/.test(n.attrs['aria-label']) && n.textContent.startsWith('08:00'));
	assert.ok(tue, 'slot button found'); fire(tue, 'click'); await flush(); assert.ok(rootEl.textContent.includes('Edit slot'));
	byId('vp-edit-type').value = tid('MT'); fire(byId('vp-edit-type'), 'change'); await setVal(byId('vp-edit-to'), '08:15'); await setVal(byId('vp-person'), 'Woche'); await setVal(byId('vp-first'), 'Wim'); await setVal(byId('vp-phone'), '0151 5550103'); await setVal(byId('vp-edit-note'), 'MA Sono'); await click('Save'); noError();
	const edited = objOf(hrefAt('2027-06-22', 480)); assert.equal(edited.typeCode, 'MT'); assert.equal(edited.endMin, 495); assert.equal(edited.state, 'booked'); assert.equal(edited.note, 'MA Sono'); assert.equal(edited.label, 'MT: Wim Woche');
	assert.ok(/Anmerkung: MA Sono/.test(events[hrefAt('2027-06-22', 480)].ics.replace(/\r\n /g, '')));
	// drag on Saturday 26 June 09:00-10:00 with KG (20 min): three slots
	const satReal = all(n => n.attrs['data-date'] === '2027-06-26')[0]; const yr = (min) => 100 + (min - 420) * 1.4; const nBefore = count(e => e.kind === 'slot');
	fire(all(n => /vp-typepick/.test(n.className) && n.textContent.includes('Krankengymnastik'))[0], 'click'); await flush();
	const sat2 = all(n => n.attrs['data-date'] === '2027-06-26')[0]; fire2(sat2, 'pointerdown', { target: sat2, clientY: yr(540), button: 0 }); fire2(sat2, 'pointerup', { target: sat2, clientY: yr(600) }); await flush(); noError();
	assert.equal(count(e => e.kind === 'slot'), nBefore, 'new slots are only noted'); assert.ok(rootEl.textContent.includes('3 changes are not rolled out yet.')); assert.equal(all(n => n.attrs['data-new']).length, 3);
	await click('Roll out changes'); noError();
	assert.equal(count(e => e.kind === 'slot') - nBefore, 3, 'three slots added on Saturday'); assert.ok(rootEl.textContent.includes('80 slots in this week'));
	await click('Log'); assert.equal(logEntries[0].action, 'weekEdit'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), nBefore);
	// reduced staffing: 7 to 11 June 2027, every fourth slot; the fourth slot on Monday (09:00) is booked
	fillName(hrefAt('2027-06-07', 540), 'Regel', 'Rita'); const nRed = count(e => e.kind === 'slot');
	await click('Reduced staffing'); await setVal(inputsOf('date')[0], '2027-06-07'); await setVal(inputsOf('date')[1], '2027-06-11'); await setVal(byId('vp-red-label'), 'Team meeting'); await click('Check affected slots'); noError();
	assert.ok(rootEl.textContent.includes('17free slots will be dropped'), 'staffing preview: ' + noteText()); assert.ok(rootEl.textContent.includes('1booked slots fall under the rule')); assert.ok(rootEl.textContent.includes('Rita Regel'));
	await click('Save reduced staffing'); noError();
	assert.equal(count(e => e.kind === 'slot'), nRed, 'nothing is deleted'); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 18, '17 free plus the substitute for the booked one'); assert.equal(objOf(hrefAt('2027-06-07', 560)).state, 'off', 'the next free slot (09:20) is dropped instead'); assert.equal(objOf(hrefAt('2027-06-07', 540)).state, 'booked');
	assert.ok(/Grund: Team meeting /.test(events[hrefAt('2027-06-07', 560)].ics.replace(/\r\n /g, '')), 'label is the reason'); assert.equal(count(e => e.kind === 'reduction'), 1, 'all-day entry with the cause'); assert.ok(Object.values(events).some(e => /SUMMARY:Team meeting \u00B7 Dr\. M\u00FCller\r\n/.test(e.ics) && /DTSTART;VALUE=DATE:20270607/.test(e.ics) && /DTEND;VALUE=DATE:20270612/.test(e.ics)));
	assert.equal(JSON.parse(stored.payload).reductions.length, 1); assert.ok(rootEl.textContent.includes('every 4th slot is dropped'));
	await click('Log'); assert.equal(logEntries[0].action, 'reduction'); await click('Undo', 0); noError(); assert.equal(count(e => e.kind === 'slot'), nRed, 'thinning undone'); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 0); assert.equal(count(e => e.kind === 'reduction'), 0); assert.equal(JSON.parse(stored.payload).reductions.length, 0);
	// option "mark for cancellation" for the booked slot
	await click('Reduced staffing'); await click('Check affected slots'); const optSel = all(n => n.tagName === 'select' && n.attrs['aria-label'] === 'Option')[0]; optSel.value = 'cancel'; fire(optSel, 'change'); await click('Save reduced staffing'); noError();
	assert.equal(count(e => e.kind === 'slot'), nRed); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 17); assert.equal(objOf(hrefAt('2027-06-07', 540)).state, 'cancel'); assert.equal(count(e => e.kind === 'reduction'), 1);
	await click('Weekly pattern'); await click('Pattern');
	// own colours per practitioner take precedence over the colour of the type
	await click('Practitioners'); fire(all(n => n.tagName === 'button' && /^Own colours/.test(n.textContent))[0], 'click'); await flush();
	const ownSel = all(n => n.tagName === 'select' && /^Colour for /.test(n.attrs['aria-label'] || ''))[0]; ownSel.value = '#DDA0DD'; fire(ownSel, 'change'); await flush(); await click('Save'); noError();
	const pr0 = JSON.parse(stored.payload).practitioners[0]; assert.equal(pr0.colors[JSON.parse(stored.payload).types[0].id], '#DDA0DD'); assert.ok(rootEl.textContent.includes('Own colours and durations (1)'));
	await click('Weekly pattern'); await click('Calendar week'); await setVal(byId('vp-week-date'), '2027-07-12'); await flush();
	const code0 = JSON.parse(stored.payload).types[0].code; fire(all(n => /vp-typepick/.test(n.className) && n.textContent.startsWith(code0))[0], 'click'); await flush();
	const dayOwn = all(n => n.attrs['data-date'] === '2027-07-13')[0]; fire2(dayOwn, 'pointerdown', { target: dayOwn, clientY: yr(540), button: 0 }); fire2(dayOwn, 'pointerup', { target: dayOwn, clientY: yr(570) }); await flush(); noError(); await click('Roll out changes'); noError();
	assert.equal(objOf(hrefAt('2027-07-13', 540)).colorHex, '#DDA0DD', 'new slot carries the practitioner colour'); assert.ok(/COLOR:plum\r\n/.test(events[hrefAt('2027-07-13', 540)].ics));
	await click('Pattern');
	// two practitioners side by side
	await click('Practitioners'); await click('Add practitioner'); await setVal(all(n => n.tagName === 'input' && n.attrs['aria-label'] === 'Name')[1], 'Dr. Zwei'); await click('Save'); noError();
	const p1id = JSON.parse(stored.payload).practitioners[0].id, p2id = JSON.parse(stored.payload).practitioners[1].id;
	await click('Weekly pattern'); let prSel = all(n => n.tagName === 'select')[0]; prSel.value = p2id; fire(prSel, 'change'); await flush();
	await click('New pattern'); await click('Add block'); await click('Save pattern'); noError();
	prSel = all(n => n.tagName === 'select')[0]; prSel.value = p1id; fire(prSel, 'change'); await flush();
	assert.equal(all(n => n.attrs['data-day'] === '1').length, 1, 'one column per day while one practitioner is shown');
	await setVal(all(n => n.attrs['data-also'] === p2id)[0], true);
	assert.equal(all(n => n.attrs['data-day'] === '1').length, 2, 'two columns per day'); assert.equal(all(n => /vp-subhead/.test(n.className)).length, 14); assert.ok(rootEl.textContent.includes('Each day shows one column per practitioner'));
	assert.equal(all(n => n.attrs['data-pract'] === p2id && n.attrs['data-day'] === '1')[0].children.filter(c => /vp-block-move/.test(c.className || '')).length, 1, 'the block of the second practitioner is in her column');
	const tue2 = all(n => n.attrs['data-pract'] === p2id && n.attrs['data-day'] === '2')[0]; fire2(tue2, 'pointerdown', { target: tue2, clientY: y(9 * 60), button: 0 }); fire2(tue2, 'pointerup', { target: tue2, clientY: y(10 * 60) }); await flush();
	await click('Save pattern'); noError();
	const pats = JSON.parse(stored.payload).patterns; assert.equal(pats.find(x => x.practitionerId === p2id).blocks.length, 2, 'drawn into the pattern of the second practitioner'); assert.equal(pats.find(x => x.practitionerId === p1id).blocks.length, 8);
	// click the block of the second practitioner: the selection bar names her
	const b2 = all(n => n.attrs['data-pract'] === p2id && n.attrs['data-day'] === '2')[0].children.find(c => /vp-block-move/.test(c.className || '')); fire2(b2, 'pointerdown', { target: b2, clientX: 150, clientY: 300, button: 0 }); fire2(b2, 'pointerup', {}); await flush();
	assert.ok(/Selected block: Dienstag 09:00.*Dr\. Zwei/.test(rootEl.textContent), 'selection bar names the practitioner'); await click('Deselect');
	// the real week shows both; a slot is added for the second practitioner into her own new calendar
	await click('Calendar week'); await setVal(byId('vp-week-date'), '2027-06-21'); await flush();
	assert.equal(all(n => n.attrs['data-date'] === '2027-06-24').length, 2, 'two columns in the real week'); assert.ok(rootEl.textContent.includes('77 slots in this week'));
	const calsBefore = cals.length, thu2 = all(n => n.attrs['data-date'] === '2027-06-24' && n.attrs['data-pract'] === p2id)[0];
	fire2(thu2, 'pointerdown', { target: thu2, clientY: yr(540), button: 0 }); fire2(thu2, 'pointerup', { target: thu2, clientY: yr(600) }); await flush(); noError(); await click('Roll out changes'); noError();
	assert.equal(count(e => e.kind === 'slot' && e.practId === p2id), 3, 'three slots for the second practitioner'); const evCals = cals.filter(c => (c.comp || 'VEVENT') === 'VEVENT'); assert.equal(cals.length, calsBefore + 1, 'a year calendar, no further waiting list'); assert.ok(evCals[evCals.length - 1].displayname.includes('Dr. Zwei 2027'));
	assert.ok(rootEl.textContent.includes('80 slots in this week')); assert.equal(all(n => n.attrs['data-pract'] === p2id && n.attrs['data-date'] === '2027-06-24')[0].children.filter(c => /vp-slot/.test(c.className || '')).length, 3);
	await click('Pattern'); await setVal(all(n => n.attrs['data-also'] === p2id)[0], false);
	// types tab renders with palette
	await click('Appointment types'); fire(all(n => n.tagName === 'button' && /Choose colour/.test(n.textContent))[0], 'click'); await flush();
	assert.equal(all(n => /vp-swatch( |$)/.test(n.className)).length, 16, 'palette shown'); fire(all(n => /vp-swatch( |$)/.test(n.className))[0], 'click'); await flush(); await click('Save'); noError();
	assert.equal(JSON.parse(stored.payload).types[0].color, '#FFB6C1');
	// ----- 0.5.4: a service books through the template and adds its own properties; taking the change over keeps them -----
	const svcHref = Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.state === 'free' && o.practId === p1id && !o.dirty && o.date > '2027-06-01'; }); assert.ok(svcHref, 'a free slot for the service');
	const svcDate = objOf(svcHref).date;
	await click('Slots'); sels = all(n => n.tagName === 'select'); sels[0].value = p1id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], svcDate); await setVal(inputsOf('date')[1], svcDate); await click('Show slots'); noError();
	events[svcHref] = { etag: '"svc1"', ics: events[svcHref].ics.replace(/\r\n /g, '').replace('Name: \\nVorname: ', 'Name: Probe\\nVorname: Jana').replace(/Anmerkung: (\r\n|\\n)/, 'Anmerkung: Reserviert bis 01.01.2026 10:00$1').replace('END:VEVENT', 'X-JOHM-CODE:R-4711\r\nX-JOHM-ORIGINAL:free\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Erinnerung\r\nTRIGGER:-PT15M\r\nEND:VALARM\r\nEND:VEVENT') };
	await click('Show slots'); noError();
	const svcIcs = events[svcHref].ics.replace(/\r\n /g, ''); assert.notEqual(events[svcHref].etag, '"svc1"', 'entry was written back');
	assert.ok(/X-VISITPLAN-STATE:booked/.test(svcIcs)); assert.ok(/\r\nX-JOHM-CODE:R-4711\r\n/.test(svcIcs), 'foreign property kept'); assert.ok(/\r\nX-JOHM-ORIGINAL:free\r\n/.test(svcIcs)); assert.ok(/BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Erinnerung\r\nTRIGGER:-PT15M\r\nEND:VALARM/.test(svcIcs), 'reminder kept');
	// ----- 0.5.5: a reservation that ran out is pointed out -----
	assert.ok(/X-VISITPLAN-NOTE:Reserviert bis 01\.01\.2026 10:00/.test(svcIcs), 'remark taken over'); assert.ok(rootEl.textContent.includes('Reserviert bis 01.01.2026 10:00 \u00B7 reservation expired'), 'expired reservation shown');
	// ----- 0.5.7: slots that do not take place stay in the calendar, each state with its own look -----
	// deleting the staffing rule brings its dropped slots back and marks the booked one as booked again
	await click('Reduced staffing'); await click('Delete', 0); noError();
	assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), 0, 'dropped slots are free again'); assert.equal(objOf(hrefAt('2027-06-07', 540)).state, 'booked'); assert.equal(count(e => e.kind === 'reduction'), 0); assert.equal(JSON.parse(stored.payload).reductions.length, 0);
	// a service reports a cancellation as done: the entry stays, with the third look
	const doneHref = hrefAt('2027-06-07', 540);
	events[doneHref] = { etag: '"done1"', ics: events[doneHref].ics.replace('X-VISITPLAN-STATE:booked', 'X-VISITPLAN-STATE:cancelled') };
	await click('Slots'); sels = all(n => n.tagName === 'select'); sels[0].value = p1id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], '2027-06-07'); await setVal(inputsOf('date')[1], '2027-06-07'); await click('Show slots'); noError();
	const doneIcs = events[doneHref].ics.replace(/\r\n /g, ''); assert.ok(/SUMMARY:ABGESAGT \u00B7 [A-Z]+: Rita Regel\r\n/.test(doneIcs), 'cancelled slot has its prefix'); assert.ok(/\r\nCOLOR:thistle\r\n/.test(doneIcs)); assert.ok(/Name: Regel/.test(doneIcs), 'the person stays in the entry');
	assert.ok(rootEl.textContent.includes('cancelled'));
	// by hand: mark another booked slot, then report the cancellation as done; and drop nothing by deleting
	const nEnd = count(e => e.kind === 'slot'); fillName(hrefAt('2027-06-07', 600), 'Hand', 'Hanna'); await click('Show slots'); noError();
	await click('Mark for cancellation', 0); noError(); await click('Cancellation done', 0); noError();
	const hand = objOf(hrefAt('2027-06-07', 600)); assert.equal(hand.state, 'cancelled'); assert.ok(/cancelled on .* by anna/.test(hand.reason), 'who and when'); assert.equal(count(e => e.kind === 'slot'), nEnd);
	assert.equal(logEntries[0].action, 'cancelDone');
	// own prefix and colour for dropped slots apply to the next change
	await click('Settings'); await setVal(all(n => n.tagName === 'input' && n.value === 'ENTF\u00C4LLT')[0], 'F\u00C4LLT AUS'); const offSel = all(n => n.tagName === 'select' && n.value === '#D3D3D3')[0]; offSel.value = '#C0C0C0'; fire(offSel, 'change'); await flush(); await click('Save'); noError();
	await click('Vacation'); sels = all(n => n.tagName === 'select'); sels[0].value = p1id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], '2027-06-08'); await setVal(inputsOf('date')[1], '2027-06-08'); await click('Check affected slots'); noError(); await click('Save vacation'); noError();
	const off2 = Object.values(events).find(e => /X-VISITPLAN-STATE:off/.test(e.ics)).ics.replace(/\r\n /g, ''); assert.ok(/SUMMARY:F\u00C4LLT AUS \u00B7 /.test(off2), 'own prefix'); assert.ok(/\r\nCOLOR:silver\r\n/.test(off2), 'own colour');
	// "Make free again" in the slot list
	await click('Slots'); await setVal(inputsOf('date')[0], '2027-06-08'); await setVal(inputsOf('date')[1], '2027-06-08'); await click('Show slots'); noError();
	const nOff = count(e => e.kind === 'slot' && e.state === 'off'); assert.ok(nOff > 0); assert.ok(rootEl.textContent.includes('dropped')); await click('Make free again', 0); noError(); assert.equal(count(e => e.kind === 'slot' && e.state === 'off'), nOff - 1);
	// ----- 0.5.8: move slots and change their type by dragging in the calendar week; nothing is written before the roll out -----
	const dayOf = (date) => Object.keys(events).map(h => Object.assign(objOf(h) || {}, { h })).filter(o => o.kind === 'slot' && o.practId === p1id && o.date === date).sort((x, y) => x.startMin - y.startMin);
	const p1dates = [...new Set(Object.keys(events).map(objOf).filter(o => o && o.kind === 'slot' && o.practId === p1id && o.date > '2027-06-12').map(o => o.date))].sort();
	const wkDate = p1dates.find(d => { const r = dayOf(d); return r.length >= 3 && r.every(o => o.state === 'free') && r[1].startMin === r[0].endMin; }); assert.ok(wkDate, 'a day with free slots only');
	await click('Weekly pattern'); await click('Calendar week'); await setVal(byId('vp-week-date'), wkDate); await flush();
	const btnOf = (uid) => all(n => n.attrs['data-uid'] === uid)[0], colOf = () => all(n => n.attrs['data-date'] === wkDate && n.attrs['data-pract'] === p1id)[0];
	const dragSlot = async (uid, dMin) => { const b = btnOf(uid); fire2(b, 'pointerdown', { button: 0, clientY: 300 }); fire2(b, 'pointermove', { clientY: 300 + dMin * 1.4 }); fire2(b, 'pointerup', { clientY: 300 + dMin * 1.4 }); await flush(); };
	const day0 = dayOf(wkDate), lastSlot = day0[day0.length - 1], firstSlot = day0[0], w0 = writes;
	await dragSlot(lastSlot.uid, 30); noError();
	assert.ok(rootEl.textContent.includes('1 changes are not rolled out yet.'), 'move is noted'); assert.equal(writes, w0, 'nothing written yet'); assert.equal(objOf(lastSlot.h).startMin, lastSlot.startMin);
	assert.ok(/vp-slot-pending/.test(btnOf(lastSlot.uid).className)); assert.ok(btnOf(lastSlot.uid).textContent.includes(C.fromMin(lastSlot.startMin + 30)));
	// onto a neighbour: refused
	await dragSlot(firstSlot.uid, 15); assert.ok(noteText().includes('There is another slot at that time.')); assert.ok(rootEl.textContent.includes('1 changes are not rolled out yet.'));
	// back to where it was: the change is gone; then move it again
	await dragSlot(lastSlot.uid, -30); assert.ok(!byId('vp-pending'), 'no change left'); await dragSlot(lastSlot.uid, 30);
	// change the type of the first slots by dragging across them, to a type of another length
	const other = JSON.parse(stored.payload).types.find(t => t.code !== firstSlot.typeCode && +t.duration !== firstSlot.endMin - firstSlot.startMin && +t.duration <= 2 * (firstSlot.endMin - firstSlot.startMin));
	assert.ok(other, 'a type of another length'); assert.equal(day0[1].startMin, firstSlot.endMin, 'two adjoining slots');
	await click('Change type'); fire(all(n => /vp-typepick/.test(n.className) && n.textContent.startsWith(other.code))[0], 'click'); await flush();
	const col = colOf(); fire2(col, 'pointerdown', { target: col, button: 0, clientY: yr(firstSlot.startMin) }); fire2(col, 'pointermove', { clientY: yr(day0[1].endMin) }); fire2(col, 'pointerup', { clientY: yr(day0[1].endMin) }); await flush(); noError();
	const span = day0[1].endMin - firstSlot.startMin, nNew = Math.floor(span / other.duration);
	assert.ok(rootEl.textContent.includes((1 + 2 + nNew) + ' changes are not rolled out yet.'), 'two slots go, ' + nNew + ' come: ' + noteText()); assert.equal(writes, w0, 'still nothing written');
	assert.equal(all(n => n.attrs['data-new']).length, nNew); assert.ok(!btnOf(firstSlot.uid), 'replaced slots are not shown any more');
	// roll out after confirmation
	const nDay = day0.length; await click('Roll out changes'); noError();
	const day1 = dayOf(wkDate); assert.equal(day1.length, nDay - 2 + nNew); assert.ok(day1.some(o => o.uid === lastSlot.uid && o.startMin === lastSlot.startMin + 30), 'moved in the calendar');
	assert.equal(day1.filter(o => o.typeCode === other.code && o.startMin >= firstSlot.startMin && o.endMin <= day0[1].endMin).length, nNew, 'new type in the calendar'); assert.ok(!byId('vp-pending'));
	assert.ok(noteText().includes((3 + nNew) + ' changes were rolled out.')); assert.equal(logEntries[0].action, 'weekEdit');
	// and back
	await click('Log'); await click('Undo', 0); noError(); const day2 = dayOf(wkDate);
	assert.deepEqual(day2.map(o => o.startMin + ' ' + o.typeCode), day0.map(o => o.startMin + ' ' + o.typeCode), 'roll out undone');
	// discarding leaves the calendar alone
	await click('Weekly pattern'); await click('Move and add'); await dragSlot(dayOf(wkDate).slice(-1)[0].uid, 15); assert.ok(byId('vp-pending')); const w1 = writes; await click('Discard changes'); assert.ok(!byId('vp-pending')); assert.equal(writes, w1);
	// ----- 0.5.9: the calendar is the truth; a pattern can be read back from a real week -----
	const wkMon = C.mondayOf(wkDate), wkSun = C.addDays(wkMon, 6), wkSlots = Object.keys(events).map(objOf).filter(o => o && o.kind === 'slot' && o.practId === p1id && o.date >= wkMon && o.date <= wkSun);
	const patOf = () => JSON.parse(stored.payload).patterns.find(x => x.practitionerId === p1id && x.id === VP.ui.state().plan.patternId);
	const w2 = writes; await click('Use this week as the weekly plan'); noError();
	assert.equal(writes, w2, 'the calendar is not touched'); assert.ok(noteText().includes('The weekly plan now matches'), noteText()); assert.ok(!byId('vp-empty-pattern'));
	const taken = patOf().blocks.filter(b => (+b.week || 1) === VP.ui.state().plan.week); assert.ok(taken.length > 0, 'pattern stored with blocks');
	const minutes = taken.reduce((n, b) => n + C.toMin(b.end) - C.toMin(b.start), 0); assert.equal(minutes, wkSlots.reduce((n, o) => n + o.endMin - o.startMin, 0), 'the blocks cover exactly the slots of the week');
	assert.ok(taken.every(b => JSON.parse(stored.payload).types.some(t => t.id === b.typeId) && b.weekday >= 1 && b.weekday <= 7));
	// an empty week offers the way to the first week that has slots
	await click('Calendar week'); await setVal(byId('vp-week-date'), '2027-01-04'); await flush(); assert.ok(rootEl.textContent.includes('No slots in this week.'));
	const firstDate = Object.keys(events).map(objOf).filter(o => o && o.kind === 'slot' && o.practId === p1id && o.date >= '2027-01-04').map(o => o.date).sort()[0];
	await click('Go to the next week with slots'); noError(); await flush(); assert.equal(VP.ui.state().plan.weekStart, C.mondayOf(firstDate)); assert.ok(!rootEl.textContent.includes('No slots in this week.'));
	// ----- 0.5.11: clean up dropped and cancelled slots in bulk -----
	const offN = () => count(e => e.kind === 'slot' && e.state === 'off'), offDate = Object.keys(events).map(objOf).filter(o => o && o.kind === 'slot' && o.state === 'off' && o.practId === p1id)[0].date;
	await click('Slots'); sels = all(n => n.tagName === 'select'); sels[0].value = p1id; fire(sels[0], 'change'); await flush();
	await setVal(inputsOf('date')[0], offDate); await setVal(inputsOf('date')[1], offDate); await click('Show slots'); noError(); assert.ok(byId('vp-cleanup'));
	const offDay = offN(), slotsAll = count(e => e.kind === 'slot'); assert.ok(offDay > 1);
	fire(all(n => n.tagName === 'button' && /^Make \d+ dropped slots free again$/.test(n.textContent))[0], 'click'); await flush(); noError();
	assert.equal(offN(), 0, 'all dropped slots of the day are free again'); assert.equal(count(e => e.kind === 'slot'), slotsAll); assert.equal(logEntries[0].action, 'bulkRestore');
	await click('Log'); await click('Undo', 0); noError(); assert.equal(offN(), offDay, 'back to dropped'); assert.ok(Object.values(events).some(e => /X-VISITPLAN-STATE:off/.test(e.ics) && /Grund: /.test(e.ics.replace(/\r\n /g, ''))), 'with the reason');
	await click('Slots'); await click('Show slots'); fire(all(n => n.tagName === 'button' && /^Delete \d+ dropped slots$/.test(n.textContent))[0], 'click'); await flush(); noError();
	assert.equal(offN(), 0); assert.equal(count(e => e.kind === 'slot'), slotsAll - offDay, 'dropped slots are gone from the calendar'); assert.equal(logEntries[0].action, 'purgeDropped');
	await click('Log'); await click('Undo', 0); noError(); assert.equal(offN(), offDay, 'purge undone: the slots are back as dropped'); assert.equal(count(e => e.kind === 'slot'), slotsAll);
	// cancelled slots: removed with their names, logged without undo data
	const doneN = () => count(e => e.kind === 'slot' && e.state === 'cancelled'); assert.ok(doneN() >= 2);
	await click('Slots'); await setVal(inputsOf('date')[0], '2027-06-07'); await setVal(inputsOf('date')[1], '2027-06-07'); await click('Show slots'); noError();
	fire(all(n => n.tagName === 'button' && /^Delete \d+ cancelled slots$/.test(n.textContent))[0], 'click'); await flush(); noError();
	assert.equal(doneN(), 0); assert.equal(logEntries[0].action, 'purgeCancelled'); assert.ok(!logEntries[0].undo, 'no personal data in the log');
	// ----- 0.5.12: import the entries of an old calendar by rules -----
	const tps = JSON.parse(stored.payload).types, oldCal = '/dav/calendars/anna/personal/';
	const oldEv = (id, title, hhmm, hhmm2, extra) => { events[oldCal + id + '.ics'] = { etag: '"old' + id + '"', ics: 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:' + id + '\r\nDTSTART;TZID=Europe/Berlin:20280306T' + hhmm + '00\r\nDTEND;TZID=Europe/Berlin:20280306T' + hhmm2 + '00\r\nSUMMARY:' + title + '\r\n' + (extra || '') + 'END:VEVENT\r\nEND:VCALENDAR\r\n' }; };
	oldEv('o1', tps[0].code + ' Probe\\, Jana', '0900', '0920', 'DESCRIPTION:bringt Befund mit\r\n'); oldEv('o2', tps[1].code.toLowerCase() + ': Max Beispiel\; Knie', '1000', '1030'); oldEv('o3', 'Holle', '1100', '1130'); oldEv('o4', tps[0].code, '1200', '1220');
	events[oldCal + 'o5.ics'] = { etag: '"oldo5"', ics: 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:o5\r\nDTSTART;VALUE=DATE:20280306\r\nDTEND;VALUE=DATE:20280307\r\nSUMMARY:Geburtstag\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n' };
	const oldBefore = JSON.stringify(Object.keys(events).filter(h => h.startsWith(oldCal)).map(h => events[h].ics)), day28 = () => Object.keys(events).filter(h => !h.startsWith(oldCal)).map(objOf).filter(o => o && o.kind === 'slot' && o.date === '2028-03-06').sort((x, y) => x.startMin - y.startMin);
	await click('Import'); await setVal(byId('vp-imp-cal'), 'anna/personal'); await setVal(inputsOf('date')[0], '2028-03-06'); await setVal(inputsOf('date')[1], '2028-03-06'); await setVal(byId('vp-imp-default'), tps[2].id);
	// a double booking in the old calendar is listed apart, with a tick that is off to start with
	oldEv('o6', tps[0].code + ' Doppelt\\, Dora', '0910', '0930'); await click('Show preview'); noError();
	assert.ok(rootEl.textContent.includes('1overlap another old entry: tick below what to import')); assert.ok(rootEl.textContent.includes('4entries will be imported')); assert.ok(rootEl.textContent.includes('Overlap another old entry (1)')); assert.ok(rootEl.textContent.includes('Jana'), 'the entry it overlaps is named');
	assert.equal(all(n => n.attrs['data-imp-on'] === 'o6')[0].checked, false);
	delete events[oldCal + 'o6.ics'];
	const w5 = writes; await click('Show preview'); noError();
	assert.ok(rootEl.textContent.includes('4entries will be imported'), 'preview: ' + noteText()); assert.ok(rootEl.textContent.includes('1of them without a fitting rule')); assert.ok(rootEl.textContent.includes('1 all-day, cancelled or VisitPlan entries are skipped')); assert.equal(writes, w5, 'the preview writes nothing');
	await click('Import now'); noError(); const got = day28();
	assert.deepEqual(got.map(o => C.fromMin(o.startMin) + ' ' + o.typeCode + ' ' + o.state + ' ' + C.fullName(o)), ['09:00 ' + tps[0].code + ' booked Jana Probe', '10:00 ' + tps[1].code + ' booked Max Beispiel', '11:00 ' + tps[2].code + ' booked Holle', '12:00 ' + tps[0].code + ' free ']);
	assert.equal(got[1].note, 'Knie'); assert.equal(got[0].notes, 'bringt Befund mit', 'the old description is kept below the template'); assert.equal(got[0].endMin - got[0].startMin, 20, 'the length of the old entry is kept'); assert.ok(got.every(o => o.practId === p1id && /^imp:o\d:/.test(o.ref)));
	assert.equal(JSON.stringify(Object.keys(events).filter(h => h.startsWith(oldCal)).map(h => events[h].ics)), oldBefore, 'the old calendar is untouched'); assert.equal(logEntries[0].action, 'import'); assert.ok(!JSON.stringify(logEntries[0]).includes('Probe'), 'no names in the log');
	assert.equal(JSON.parse(stored.payload).importRules.length, tps.length, 'the rules are stored');
	// a second run finds nothing new
	await click('Show preview'); noError(); assert.ok(rootEl.textContent.includes('0entries will be imported')); assert.ok(rootEl.textContent.includes('4were imported before'));
	// the import can be taken back whole, booked slots included
	await click('Log'); await click('Undo', 0); noError(); assert.equal(day28().length, 0, 'import undone');
	// ----- 0.5.14: entries without a rule get a tick and their own target -----
	oldEv('o7', 'Ferien - nichts eintragen', '1300', '1400'); await click('Import'); await click('Show preview'); noError();
	assert.ok(rootEl.textContent.includes('5entries will be imported')); assert.ok(rootEl.textContent.includes('Without a fitting rule (2)'));
	await setVal(all(n => n.attrs['data-imp-as'] === 'o3')[0], 'note'); await setVal(all(n => n.attrs['data-imp-on'] === 'o7')[0], false);
	// an entry that overlaps another old entry is taken along once it is ticked, with the type chosen for it
	oldEv('o6', tps[0].code + ' Doppelt\\, Dora', '0910', '0930'); await click('Show preview'); noError(); assert.equal(all(n => n.attrs['data-imp-as'] === 'o3')[0].value, 'note', 'choices survive a new preview');
	await setVal(all(n => n.attrs['data-imp-on'] === 'o6')[0], true); await setVal(all(n => n.attrs['data-imp-as'] === 'o6')[0], tps[1].id);
	await click('Import now'); noError(); assert.ok(noteText().includes('5 entries were imported'), noteText());
	assert.deepEqual(day28().map(o => C.fromMin(o.startMin) + ' ' + o.typeCode + ' ' + C.fullName(o)), ['09:00 ' + tps[0].code + ' Jana Probe', '09:10 ' + tps[1].code + ' Dora Doppelt', '10:00 ' + tps[1].code + ' Max Beispiel', '12:00 ' + tps[0].code + ' '], 'no slot for the note and none for the unticked entry; the ticked double is there');
	const noteEv = Object.keys(events).filter(h => !h.startsWith(oldCal)).map(h => events[h].ics).filter(x => /X-VISITPLAN-KIND:note/.test(x)); assert.equal(noteEv.length, 1); assert.ok(/SUMMARY:Holle\r\n/.test(noteEv[0])); assert.ok(/DTSTART;TZID=Europe\/Berlin:20280306T110000/.test(noteEv[0]));
	// the note counts as imported; the unticked entry is offered again
	await click('Show preview'); noError(); assert.ok(rootEl.textContent.includes('5were imported before')); assert.ok(rootEl.textContent.includes('1entries will be imported'));
	await click('Log'); await click('Undo', 0); noError(); assert.equal(day28().length, 0); assert.equal(Object.values(events).filter(e => /X-VISITPLAN-KIND:note/.test(e.ics)).length, 0, 'undo removes the note too');
	// ----- 0.5.17: a new colour of a type reaches the slots that exist, booked ones too -----
	const t0 = JSON.parse(stored.payload).types[0], ofT0 = () => Object.keys(events).map(objOf).filter(o => o && o.kind === 'slot' && o.typeCode === t0.code && o.practId === p2id && o.start.getTime() > Date.now());
	fillName(Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.typeCode === t0.code && o.practId === p2id && o.state === 'free' && o.start.getTime() > Date.now(); }), 'Farbe', 'Frieda');
	const colBefore = ofT0().map(o => o.colorHex); assert.ok(colBefore.length >= 2); assert.ok(colBefore.every(c => c !== '#F0E68C'));
	await click('Appointment types'); const pickBtn = () => all(n => n.tagName === 'button' && /Choose colour/.test(n.textContent))[0], sw = () => all(n => /vp-swatch( |$)/.test(n.className));
	fire(pickBtn(), 'click'); await flush(); if (!sw().length) { fire(pickBtn(), 'click'); await flush(); } fire(sw()[3], 'click'); await flush();
	fire(all(n => n.attrs['data-recolor'] === t0.id)[0], 'click'); await flush(); await flush(); noError();
	assert.equal(JSON.parse(stored.payload).types[0].color, '#F0E68C', 'the colour is saved first'); assert.ok(ofT0().every(o => o.colorHex === '#F0E68C'), 'all future slots of the type, the booked one too'); assert.ok(ofT0().some(o => o.state === 'booked' && o.person === 'Farbe'), 'the booking is untouched');
	assert.ok(Object.values(events).some(e => /COLOR:khaki\r\n/.test(e.ics))); assert.equal(logEntries[0].action, 'recolor');
	await click('Log'); await click('Undo', 0); noError(); assert.deepEqual(ofT0().map(o => o.colorHex), colBefore, 'recolouring undone, the booked slot included');
	// ----- 0.5.18: switch for the save-time sync on the server, on unless switched off -----
	await click('Settings'); const syncBox = () => all(n => n.tagName === 'label' && n.textContent.includes('Update a slot at once'))[0].children.find(c => c.tagName === 'input');
	assert.equal(syncBox().checked, true, 'the sync is on by default'); await setVal(syncBox(), false); await click('Save', 0); noError();
	assert.equal(JSON.parse(stored.payload).settings.serverSync, false, 'switching it off is stored for the server');
	await setVal(syncBox(), true); await click('Save', 0); noError(); assert.equal(JSON.parse(stored.payload).settings.serverSync, true);
	// ----- 0.5.19: every slot links to its own dialog in VisitPlan; name, first name and phone are required to book -----
	globalThis.location = { origin: 'https://cloud.example.org', hash: '' };
	const UI = globalThis.VisitPlan.ui, unf = (h) => events[h].ics.replace(/\r\n /g, '');
	const linkH = Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.state === 'free' && o.start.getTime() > Date.now() && /\\nAnmerkung: /.test(unf(h)) && !/In VisitPlan bearbeiten/.test(unf(h)); });
	const lo = objOf(linkH), linkOf = (o, date) => '#slot=' + encodeURIComponent(o.practId) + '/' + (date || o.date) + '/' + encodeURIComponent(o.uid);
	globalThis.location.hash = linkOf(lo); await UI.openFromLink(); await flush(); noError();
	assert.ok(byId('vp-person'), 'the link opens the dialog of the slot'); assert.ok(rootEl.textContent.includes('Back to the calendar'));
	const backA = all(n => n.tagName === 'a' && /Back to the calendar/.test(n.textContent))[0]; assert.equal(backA.attrs.href, '/index.php/apps/calendar/timeGridWeek/' + lo.date, 'back to the day of the slot, not to today');
	const pick = byId('vp-pick-slot'), sameDay = UI.state().slots.rows.filter(r => r.date === lo.date && r.state === 'free' && r.practId === lo.practId);
	if (sameDay.length > 1) {
		assert.equal(pick.value, lo.uid); await setVal(byId('vp-person'), 'Wahl'); const alt = sameDay.find(r => r.uid !== lo.uid);
		await setVal(pick, alt.uid); assert.equal(UI.state().modal.row.uid, alt.uid, 'another free slot of the day chosen in the dialog'); assert.equal(byId('vp-person').value, 'Wahl', 'what was typed stays');
		await setVal(byId('vp-pick-slot'), lo.uid); assert.equal(UI.state().modal.row.uid, lo.uid);
	} else { assert.ok(!pick, 'no choice with a single free slot'); }
	assert.ok(unf(linkH).includes('\u25B6 In VisitPlan bearbeiten: https://cloud.example.org/index.php/apps/visitplan/' + linkOf(lo)), 'slots shown get the link written in');
	assert.ok(unf(linkH).includes('\\nPflichtfelder: Name\\, Vorname\\, Telefon\\nName: '), 'and the line with the required fields');
	await setVal(byId('vp-person'), 'Link'); await setVal(byId('vp-first'), 'Lina'); await click('Save'); assert.equal(noteText(), 'Please fill in: Phone.');
	await setVal(byId('vp-phone'), '0151 5550104'); await click('Save'); noError();
	const booked = objOf(linkH); assert.equal(booked.state, 'booked'); assert.equal(booked.phone, '0151 5550104'); assert.equal(booked.noLink, false);
	assert.equal(C.parseDescription(booked.description).notes, '', 'the fixed lines are not kept as a note');
	// moved in the Calendar app: the link still finds the slot within the year
	const movedDay = C.addDays(lo.date, lo.date.endsWith('-12-31') ? -1 : 1); globalThis.location.hash = linkOf(lo, movedDay); await UI.openFromLink(); await flush(); noError();
	assert.ok(byId('vp-person') && byId('vp-person').value === 'Link', 'found on its real day');
	await click('Cancel');
	globalThis.location.hash = '#slot=' + encodeURIComponent(lo.practId) + '/' + lo.date + '/nope'; await UI.openFromLink(); await flush();
	assert.ok(/not found/.test(noteText())); assert.ok(!byId('vp-person'));
	// a booking typed into the Calendar app without contact details is still shown with a warning
	const calH = Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.state === 'free' && o.date === lo.date && o.practId === lo.practId && h !== linkH; });
	if (calH) { fillName(calH, 'Ohne', 'Olga'); await click('Show slots'); noError(); assert.ok(rootEl.textContent.includes('no contact details')); }
	globalThis.location = undefined;
	// ----- 0.5.21: waiting list (Nachrückliste): a slot a patient gives back is offered after the reception presses "Offer" -----
	const waits = () => Object.keys(events).filter(h => /BEGIN:VTODO/.test(events[h].ics)).map(h => C.todoToObj(C.parseIcs(events[h].ics, 'VTODO')[0]));
	await click('Waiting list'); const wlPract = all(n => n.tagName === 'select' && n.children.some(o => o.value === lo.practId))[0]; await setVal(wlPract, lo.practId);
	await click('Show waiting list'); noError(); assert.ok(rootEl.textContent.includes('Nobody is waiting.'));
	const listsBefore = cals.filter(c => c.comp === 'VTODO').length;
	const addW = async (name, first, urgent) => {
		await setVal(byId('vp-wl-person'), name); await setVal(byId('vp-wl-first'), first);
		byId('vp-wl-type').value = tid(lo.typeCode); fire(byId('vp-wl-type'), 'change'); await setVal(byId('vp-wl-from'), C.addDays(lo.date, -7)); await setVal(byId('vp-wl-to'), C.addDays(lo.date, 7));
		if (urgent) { await setVal(byId('vp-wl-urgent'), true); } await setVal(byId('vp-wl-mail'), true); await click('Add');
	};
	await addW('Warte', 'Wanda'); assert.equal(noteText(), 'Please fill in: Phone.', 'phone required on the waiting list too');
	await setVal(byId('vp-wl-phone'), '0151 5550105'); await click('Add'); noError();
	assert.equal(cals.filter(c => c.comp === 'VTODO').length, listsBefore, 'the waiting list was there already'); const wlKey = JSON.parse(stored.payload).waitlist, wlHref = cals.find(c => c.key === wlKey).href;
	assert.ok(Object.keys(events).some(h => h.startsWith(wlHref) && /Wanda/.test(events[h].ics)), 'the entry is on the one waiting list'); assert.ok(/X-VISITPLAN-PRACTITIONER:/.test(events[Object.keys(events).find(h => /Wanda/.test(events[h].ics))].ics), 'with the practitioner in the entry');
	assert.equal(waits().length, 1); assert.equal(waits()[0].status, 'wait'); assert.equal(waits()[0].viaMail, true); assert.ok(rootEl.textContent.includes('Wanda Warte'));
	assert.equal(logEntries[0].action, 'waitAdd'); assert.ok(!JSON.stringify(logEntries[0]).includes('Warte'), 'no names in the log');
	// the slot booked through the link earlier is given back: then the waiting list fits
	await click('Slots'); await setVal(inputsOf('date')[0], lo.date); await setVal(inputsOf('date')[1], lo.date); await click('Show slots'); noError();
	assert.equal(objOf(linkH).state, 'booked');
	const inRow = (b, prefix) => { let n = b; while (n && n.tagName !== 'tr') { n = n.parentNode; } return !!n && n.children[0].textContent.startsWith(prefix); };
	fire(all(n => n.tagName === 'button' && n.textContent.trim() === 'Release').find(b => inRow(b, C.fromMin(lo.startMin) + '\u2013')), 'click'); await flush(); noError();
	assert.equal(objOf(linkH).state, 'free'); assert.ok(objOf(linkH).freed, 'the moment it became free is kept'); assert.ok(/X-VISITPLAN-FREED:/.test(events[linkH].ics));
	assert.ok(rootEl.textContent.includes('1 on the waiting list fit. Next: Wanda Warte'), 'who fits is shown');
	await click('Offer'); noError();
	const held = objOf(linkH); assert.equal(held.state, 'booked'); assert.equal(held.person, 'Warte'); assert.ok(/^Reserviert bis \d\d\.\d\d\.\d{4} \d\d:\d\d$/.test(held.note), 'held with a reservation'); assert.ok(!held.freed);
	assert.equal(waits()[0].status, 'offered'); assert.equal(waits()[0].offer, lo.uid); assert.ok(rootEl.textContent.includes('Offered from the waiting list until'));
	assert.equal(logEntries[0].action, 'offer'); assert.ok(!JSON.stringify(logEntries[0]).includes('Warte'));
	await click('Declined'); noError();
	assert.equal(objOf(linkH).state, 'free'); assert.equal(waits()[0].status, 'wait'); assert.deepEqual(waits()[0].declined, [lo.uid]); assert.ok(!rootEl.textContent.includes('on the waiting list fit'), 'not offered to the same person again');
	// a second person, urgent: offered and accepted
	await click('Waiting list'); await addW('Eilig', 'Emil', true); await setVal(byId('vp-wl-phone'), '0151 5550106'); await click('Add'); noError();
	assert.ok(rootEl.textContent.includes('urgent'));
	await click('Slots'); await click('Show slots'); noError(); assert.ok(rootEl.textContent.includes('1 on the waiting list fit. Next: Emil Eilig'));
	await click('Offer'); noError(); await click('Accepted'); noError();
	const acc = objOf(linkH); assert.equal(acc.state, 'booked'); assert.equal(acc.person, 'Eilig'); assert.equal(acc.note, '', 'the reservation is gone');
	const emil = waits().find(w => w.person === 'Eilig'); assert.equal(emil.status, 'booked'); assert.equal(emil.booked, lo.uid);
	await click('Waiting list'); await click('Show waiting list'); assert.ok(!rootEl.textContent.includes('Emil Eilig'), 'finished entries hidden'); assert.ok(rootEl.textContent.includes('Wanda Warte'));
	await click('Remove'); noError(); assert.equal(waits().find(w => w.person === 'Warte').status, 'gone');
	// ----- 0.5.22: who cancelled stays on the freed slot and is cleared with the next booking -----
	const fbH = Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.state === 'free' && o.date === lo.date && o.practId === lo.practId && h !== linkH; });
	events[fbH] = { etag: '"fb1"', ics: events[fbH].ics.replace('END:VEVENT', 'X-VISITPLAN-FREED:20270105T101200Z\r\nX-VISITPLAN-FREED-BY:Erika Beispiel\\, Absage per Mail\r\nEND:VEVENT') };
	const fbo = objOf(fbH); assert.equal(fbo.freedBy, 'Erika Beispiel, Absage per Mail');
	await click('Slots'); await click('Show slots'); noError(); assert.ok(rootEl.textContent.includes('Given back: Erika Beispiel, Absage per Mail'));
	fire(all(n => n.tagName === 'button' && n.textContent.trim() === 'Book').find(b => inRow(b, C.fromMin(fbo.startMin) + '\u2013')), 'click'); await flush();
	await setVal(byId('vp-person'), 'Neu'); await setVal(byId('vp-first'), 'Nina'); await setVal(byId('vp-phone'), '0151 5550107'); await click('Save'); noError();
	assert.equal(objOf(fbH).state, 'booked'); assert.ok(!/FREED/.test(events[fbH].ics), 'who cancelled is gone with the new booking');
	// ----- 0.5.23: warnings for overlapping blocks and one-off resources; past slots cannot be booked -----
	await click('Weekly pattern'); assert.ok(!byId('vp-overlap'));
	const patB = UI.state().cfg.patterns[0].blocks, first = patB[0]; patB.push(Object.assign({}, first, { id: 'ovl1' })); await click('Weekly pattern');
	assert.ok(byId('vp-overlap') && /Blocks overlap/.test(byId('vp-overlap').textContent), 'overlap is warned about'); patB.pop(); await click('Weekly pattern'); assert.ok(!byId('vp-overlap'));
	// past: no booking
	const pastH = Object.keys(events).find(h => { const o = objOf(h); return o && o.kind === 'slot' && o.state === 'free' && o.date === lo.date && o.practId === lo.practId && h !== fbH && h !== linkH; }), po = objOf(pastH);
	const nowReal = Date.now; Date.now = () => po.start.getTime() + 60000;
	await click('Slots'); await click('Show slots'); noError();
	assert.ok(!all(n => n.tagName === 'button' && n.textContent.trim() === 'Book').some(b => inRow(b, C.fromMin(po.startMin) + '\u2013')), 'no Book button on a past slot');
	globalThis.location = { origin: 'https://cloud.example.org', hash: '#slot=' + encodeURIComponent(po.practId) + '/' + po.date + '/' + encodeURIComponent(po.uid) }; await UI.openFromLink(); await flush();
	assert.ok(/in the past/.test(noteText())); assert.ok(!byId('vp-person')); globalThis.location = undefined; Date.now = nowReal;
	// one-off resource: a parallel booking at the same time with the same resource is warned about
	await click('Appointment types'); const resIn = all(n => n.tagName === 'input' && n.attrs['aria-label'] === 'One-off resource')[types.findIndex(t => t.code === lo.typeCode)];
	await setVal(resIn, 'Sono'); await click('Save'); noError(); assert.equal(JSON.parse(stored.payload).types.find(t => t.code === lo.typeCode).resource, 'Sono');
	const calOf = pastH.slice(0, pastH.lastIndexOf('/') + 1), paraH = calOf + 'para.ics';
	events[paraH] = { etag: '"para"', ics: C.buildIcs(Object.assign({}, po, { uid: 'para', state: 'booked', person: 'Parallel', firstName: 'Paula', phone: '1', extra: [] }), 'ABSAGEN') };
	let asked = ''; const realConfirm = globalThis.confirm; globalThis.confirm = (m) => { asked = m; return false; };
	await click('Slots'); await click('Show slots'); noError();
	fire(all(n => n.tagName === 'button' && n.textContent.trim() === 'Book').find(b => inRow(b, C.fromMin(po.startMin) + '\u2013')), 'click'); await flush();
	await setVal(byId('vp-person'), 'Ressource'); await setVal(byId('vp-first'), 'Rita'); await setVal(byId('vp-phone'), '0151 5550108'); await click('Save');
	assert.ok(/"Sono" is already in use at that time/.test(asked), 'asked before a double use'); assert.equal(objOf(pastH).state, 'free', 'not booked when the answer is no');
	globalThis.confirm = () => true; await click('Save'); noError(); assert.equal(objOf(pastH).state, 'booked'); globalThis.confirm = realConfirm;
	// ----- 0.5.25/0.5.30: "Create the list" creates nothing twice -----
	const nowL = Date.now; Date.now = () => Date.parse('2027-03-01T10:00:00Z');
	const nTodo = cals.filter(c => c.comp === 'VTODO').length; await click('Waiting list'); await click('Create the list'); noError();
	assert.equal(cals.filter(c => c.comp === 'VTODO').length, nTodo, 'nothing twice'); assert.equal(noteText(), 'The waiting list is already there.');
	// ----- 0.5.26/0.5.30: people who take any practitioner carry no practitioner in the entry -----
	await click('Show waiting list'); byId('vp-wl-pract').value = '*'; fire(byId('vp-wl-pract'), 'change'); await flush();
	await click('Show waiting list'); noError(); assert.ok(rootEl.textContent.includes('Nobody is waiting.'));
	const pList = cals.find(c => c.key === JSON.parse(stored.payload).waitlist), inPList = () => Object.keys(events).filter(h => h.startsWith(pList.href));
	const nPList = inPList().length;
	await setVal(byId('vp-wl-person'), 'Frei'); await setVal(byId('vp-wl-first'), 'Fritzi'); await setVal(byId('vp-wl-phone'), '0151 5550109');
	byId('vp-wl-type').value = tid(lo.typeCode); fire(byId('vp-wl-type'), 'change'); await setVal(byId('vp-wl-from'), '2027-03-02'); await setVal(byId('vp-wl-to'), '2027-03-26'); await click('Add'); noError();
	assert.equal(inPList().length, nPList + 1, 'entry on the waiting list'); const anyIcs = events[inPList().find(h => /Fritzi/.test(events[h].ics))].ics;
	assert.ok(!/X-VISITPLAN-PRACTITIONER/.test(anyIcs), 'no practitioner on the entry'); assert.ok(rootEl.textContent.includes('Fritzi Frei'));
	assert.ok(/SUMMARY:Nachrücker /.test(anyIcs), 'the title says it is a waiting-list entry');
	const oldH = pList.href + 'old.ics'; events[oldH] = { etag: '"old"', ics: anyIcs.replace(/UID:[^\r]*/, 'UID:vpw-old').replace(/SUMMARY:Nachrücker /, 'SUMMARY:') };
	await click('Show waiting list'); noError(); assert.ok(/SUMMARY:Nachrücker /.test(events[oldH].ics), 'an entry of an earlier version gets the new title'); assert.notEqual(events[oldH].etag, '"old"');
	await click('Show waiting list'); noError();
	assert.equal(C.matchWaiters({ uid: 'x', typeCode: lo.typeCode, practId: 'other', date: '2027-03-10', start: new Date('2027-03-10T09:00:00Z') }, [C.todoToObj(C.parseIcs(anyIcs, 'VTODO')[0])], Date.parse('2027-01-01T00:00:00Z')).length, 1, 'fits any practitioner long before');
	Date.now = nowL;
	// ----- 0.5.27: from the waiting list, find a free slot (also one never booked) and offer or book it -----
	const freeNow = () => Object.keys(events).filter(h => /BEGIN:VEVENT/.test(events[h].ics)).map(h => [h, objOf(h)])
		.filter(([, o]) => o && o.kind === 'slot' && o.state === 'free' && o.practId === lo.practId && o.typeCode === lo.typeCode && o.start.getTime() > Date.now() && !o.freed).sort((x, y) => x[1].start - y[1].start);
	const cand = freeNow(); assert.ok(cand.length >= 2, 'free slots that were never given back');
	const fFrom = cand[0][1].date, fTo = C.addDays(fFrom, 14), inPeriod = cand.filter(([, o]) => o.date <= fTo);
	await click('Waiting list'); byId('vp-wl-pract').value = lo.practId; fire(byId('vp-wl-pract'), 'change'); await flush(); await click('Show waiting list'); noError();
	const addF = async (name, first, phone) => {
		await setVal(byId('vp-wl-person'), name); await setVal(byId('vp-wl-first'), first); await setVal(byId('vp-wl-phone'), phone);
		byId('vp-wl-type').value = tid(lo.typeCode); fire(byId('vp-wl-type'), 'change'); await setVal(byId('vp-wl-from'), fFrom); await setVal(byId('vp-wl-to'), fTo); await click('Add'); noError();
	};
	await addF('Such', 'Susi', '0151 5550110'); assert.ok(rootEl.textContent.includes('Susi Such')); assert.ok(!byId('vp-found'));
	await click('Find a slot'); noError();
	const foundRows = () => byId('vp-found').children[1].children;
	assert.ok(rootEl.textContent.includes('Free slots for Susi Such')); assert.ok(foundRows().length >= Math.min(inPeriod.length, 30), 'the free slots of the period are offered, never booked ones too');
	assert.ok(foundRows()[0].children[0].textContent.length && foundRows()[0].textContent.includes(C.fromMin(cand[0][1].startMin)), 'earliest first');
	const susiCount = foundRows().length; await click('Offer'); noError();
	const heldF = objOf(cand[0][0]); assert.equal(heldF.state, 'booked'); assert.equal(heldF.person, 'Such'); assert.ok(/^Reserviert bis /.test(heldF.note)); assert.ok(!heldF.freed);
	const susi = waits().find(w => w.person === 'Such'); assert.equal(susi.status, 'offered'); assert.equal(susi.offer, heldF.uid); assert.ok(susi.offerUntil);
	assert.equal(logEntries[0].action, 'offer'); assert.ok(/held for Susi Such until/.test(noteText()), noteText()); assert.ok(!byId('vp-found'));
	// the answer is set in the slot list as for a given-back slot
	await click('Slots'); await setVal(inputsOf('date')[0], heldF.date); await setVal(inputsOf('date')[1], heldF.date); await click('Show slots'); noError();
	assert.ok(rootEl.textContent.includes('Offered from the waiting list until'));
	// a second person says yes at the desk: book at once
	await click('Waiting list'); await click('Show waiting list'); await addF('Fest', 'Felix', '0151 5550111');
	const felixRow = all(n => n.tagName === 'tr' && n.textContent.includes('Felix Fest'))[0]; fire(felixRow.children[felixRow.children.length - 1].children.find(b => b.textContent.trim() === 'Find a slot'), 'click'); await flush(); noError();
	assert.ok(rootEl.textContent.includes('Free slots for Felix Fest'));
	if (susiCount < 30) { assert.equal(foundRows().length, susiCount - 1, 'the held slot is no longer free'); }
	const firstFree = freeNow()[0]; await click('Book'); noError();
	const bookedF = objOf(firstFree[0]); assert.equal(bookedF.state, 'booked'); assert.equal(bookedF.person, 'Fest'); assert.equal(bookedF.phone, '0151 5550111'); assert.equal(bookedF.note, '');
	const felix = waits().find(w => w.person === 'Fest'); assert.equal(felix.status, 'booked'); assert.equal(felix.booked, bookedF.uid);
	assert.equal(logEntries[0].action, 'waitBook'); assert.ok(!JSON.stringify(logEntries[0]).includes('Fest'), 'no names in the log'); assert.ok(/is booked for/.test(noteText()));
	assert.ok(!all(n => n.tagName === 'tr' && n.textContent.includes('Felix Fest')).length, 'a booked entry leaves the list');
	// nothing fits: a period without slots of the type
	await setVal(byId('vp-wl-person'), 'Leer'); await setVal(byId('vp-wl-first'), 'Lea'); await setVal(byId('vp-wl-phone'), '0151 5550112');
	byId('vp-wl-type').value = tid(lo.typeCode); fire(byId('vp-wl-type'), 'change'); const xmas = C.parseYmd(fFrom).y + '-12-25'; await setVal(byId('vp-wl-from'), xmas); await setVal(byId('vp-wl-to'), C.addDays(xmas, 1)); await click('Add'); noError();
	const leaRow = all(n => n.tagName === 'tr' && n.textContent.includes('Lea Leer'))[0]; fire(leaRow.children[leaRow.children.length - 1].children.find(b => b.textContent.trim() === 'Find a slot'), 'click'); await flush(); noError();
	assert.ok(rootEl.textContent.includes('No free slot fits')); await click('Close'); assert.ok(!byId('vp-found-card'));
	// ----- 0.5.28: the waiting list is shown as soon as the tab opens or another practitioner is chosen -----
	await click('Slots'); await click('Waiting list'); await flush(); noError();
	assert.ok(all(n => n.tagName === 'tr' && n.textContent.includes('Lea Leer')).length, 'shown without pressing "Show waiting list"');
	byId('vp-wl-pract').value = '*'; fire(byId('vp-wl-pract'), 'change'); await flush(); noError();
	assert.ok(!all(n => n.tagName === 'tr' && n.textContent.includes('Lea Leer')).length, 'another list after choosing another practitioner');
	byId('vp-wl-pract').value = lo.practId; fire(byId('vp-wl-pract'), 'change'); await flush();
	assert.ok(all(n => n.tagName === 'tr' && n.textContent.includes('Lea Leer')).length);
	// ----- 0.5.29: "All" shows every list with the practitioner; the form asks for the practitioner itself -----
	const wlRows = () => all(n => n.tagName === 'tr' && n.parentNode && n.parentNode.tagName === 'tbody' && n.parentNode.parentNode.className === 'vp-table vp-cards');
	byId('vp-wl-pract').value = '+all'; fire(byId('vp-wl-pract'), 'change'); await flush(); noError();
	assert.ok(wlRows().some(r => r.textContent.includes('Lea Leer') && r.textContent.includes(JSON.parse(stored.payload).practitioners.find(p => p.id === lo.practId).name)), 'a bound entry with its practitioner');
	assert.ok(wlRows().some(r => r.textContent.includes('Fritzi Frei') && r.children[2].children[0].value === '*'), 'an entry without a wish: any practitioner');
	assert.equal(byId('vp-wl-for').value, lo.practId, 'the form keeps the practitioner chosen before');
	await setVal(byId('vp-wl-for'), ''); await setVal(byId('vp-wl-person'), 'Ohne'); await setVal(byId('vp-wl-first'), 'Olga'); await setVal(byId('vp-wl-phone'), '0151 5550113');
	await setVal(byId('vp-wl-to'), C.addDays(fFrom, 30)); await click('Add'); assert.equal(noteText(), 'Please choose a practitioner.');
	await setVal(byId('vp-wl-for'), '*'); await click('Add'); noError();
	const olga = waits().find(w => w.person === 'Ohne'); assert.ok(olga && !olga.practId, 'added without a practitioner');
	assert.ok(wlRows().some(r => r.textContent.includes('Olga Ohne')), 'shown in "All" right away'); assert.equal(byId('vp-wl-for').value, '*', 'the choice stays for the next entry');
	{
	// ----- 0.5.30: one waiting list; changing the practitioner only changes the field; "Undo" for 30 seconds -----
	const pIds = JSON.parse(stored.payload).practitioners.map(p => p.id), otherP = pIds.find(id => id !== lo.practId);
	const rowByName = (name) => wlRows().find(r => r.textContent.includes(name)), nAll = () => Object.keys(events).filter(h => /BEGIN:VTODO/.test(events[h].ics)).length;
	const nBefore = nAll(), leaH = Object.keys(events).find(h => /Leer/.test(events[h].ics));
	let timer30 = null; const realST = globalThis.setTimeout; globalThis.setTimeout = (fn, ms) => { if (ms === 30000) { timer30 = fn; return 0; } return realST(fn, ms); };
	await setVal(rowByName('Lea Leer').children[2].children[0], otherP); noError(); globalThis.setTimeout = realST;
	assert.equal(nAll(), nBefore, 'no new entry'); assert.ok(events[leaH].ics.includes('X-VISITPLAN-PRACTITIONER:' + otherP), 'only the field changed');
	assert.ok(/is now on the list/.test(noteText()), noteText()); assert.ok(byId('vp-note').className.includes('vp-note-light'), 'a quiet message');
	assert.equal(logEntries[0].action, 'waitMove'); assert.ok(!JSON.stringify(logEntries[0]).includes('Leer'), 'no names in the log');
	await click('Undo'); noError(); assert.ok(events[leaH].ics.includes('X-VISITPLAN-PRACTITIONER:' + lo.practId), 'undone'); assert.ok(/is back on the list/.test(noteText()));
	globalThis.setTimeout = (fn, ms) => { if (ms === 30000) { timer30 = fn; return 0; } return realST(fn, ms); };
	await setVal(rowByName('Lea Leer').children[2].children[0], '*'); noError(); globalThis.setTimeout = realST;
	assert.ok(!/X-VISITPLAN-PRACTITIONER/.test(events[leaH].ics), 'any practitioner: no field'); assert.ok(all(n => n.tagName === 'button' && n.textContent.trim() === 'Undo').length);
	timer30(); assert.ok(!all(n => n.tagName === 'button' && n.textContent.trim() === 'Undo').length, 'after 30 seconds "Undo" is gone'); assert.equal(noteText(), '');
	// lists of earlier versions are still read, and can be merged into the one list
	await D.makeCalendar('visitplan-wait-alt-2027', 'Waiting list Dr. Müller 2027', '', 'VTODO');
	const oldCal = cals[cals.length - 1]; UI.state().cfg.practitioners[0].waitlists = { 2027: oldCal.key };
	const altW = { uid: 'vpw-alt1', status: 'wait', practId: pIds[0], typeCode: lo.typeCode, from: fFrom, to: fTo, created: new Date('2026-11-20T08:00:00Z'), person: 'Alt', firstName: 'Anton', phone: '0151 5550114', email: '', note: '', declined: ['x1'], extra: ['X-JOHN-REF:42'] };
	events[oldCal.href + 'alt1.ics'] = { etag: '"alt1"', ics: C.buildTodo(altW) };
	await click('Create the list'); byId('vp-wl-pract').value = '+all'; fire(byId('vp-wl-pract'), 'change'); await flush(); noError();
	assert.ok(rowByName('Anton Alt'), 'an entry on an old list is shown'); assert.ok(byId('vp-wl-old') && /1 people still wait/.test(byId('vp-wl-old').textContent));
	await click('Merge lists'); noError();
	const mergedH = Object.keys(events).filter(h => /vpw-alt1/.test(events[h].ics));
	const inMain = mergedH.find(h => h.startsWith(pList.href)), inOld = mergedH.find(h => h.startsWith(oldCal.href));
	assert.ok(inMain && inOld, 'copied, nothing deleted'); const mw = C.todoToObj(C.parseIcs(events[inMain].ics, 'VTODO')[0]), ow = C.todoToObj(C.parseIcs(events[inOld].ics, 'VTODO')[0]);
	assert.equal(mw.status, 'wait'); assert.deepEqual(mw.declined, ['x1']); assert.equal(mw.created.toISOString(), '2026-11-20T08:00:00.000Z', 'keeps its place in the queue'); assert.ok(events[inMain].ics.includes('X-JOHN-REF:42'), 'lines of other services stay');
	assert.equal(ow.status, 'gone'); assert.equal(ow.moved, 'vpw-alt1'); assert.ok(events[inOld].ics.includes('X-VISITPLAN-MOVED:vpw-alt1'));
	assert.ok(!byId('vp-wl-old'), 'nothing left to merge'); assert.equal(wlRows().filter(r => r.textContent.includes('Anton Alt')).length, 1, 'shown once'); assert.equal(logEntries[0].action, 'waitMerge');
	}
	// ----- 0.5.32: an own calendar deleted on purpose is made anew when rolling out; someone else's stays an error -----
	{
		const pl = JSON.parse(stored.payload).practitioners.find(x => x.id === lo.practId), oldKey = pl.calendars['2027'], oldCal = cals.find(c => c.key === oldKey);
		cals.splice(cals.indexOf(oldCal), 1); Object.keys(events).filter(h => h.startsWith(oldCal.href)).forEach(h => delete events[h]);
		await click('Weekly pattern'); await click('Pattern'); const ps = all(n => n.tagName === 'select'); ps[0].value = pl.id; fire(ps[0], 'change'); await flush();
		await setVal(rollDates()[0], '2027-11-01'); await setVal(rollDates()[1], '2027-11-05'); await click('Preview'); noError();
		await click('Roll out now'); noError();
		const newKey = JSON.parse(stored.payload).practitioners.find(x => x.id === pl.id).calendars['2027'];
		assert.ok(newKey && newKey !== oldKey, 'a new calendar for 2027'); const newCal = cals.find(c => c.key === newKey);
		assert.ok(Object.keys(events).some(h => h.startsWith(newCal.href) && /BEGIN:VEVENT/.test(events[h].ics)), 'slots in the new calendar');
		const other = UI.state().cfg.practitioners.find(x => x.id === pl.id); other.calendars['2027'] = 'someone-else/visitplan-x-2027';
		await click('Preview'); assert.ok(/not available to you/.test(noteText()), 'a calendar of someone else: ask to share');
		other.calendars['2027'] = newKey;
	}
	// ----- 0.5.33: appointment types per practitioner -----
	{
		const cfg0 = JSON.parse(stored.payload), me = cfg0.practitioners.find(x => x.id === lo.practId), types = cfg0.types;
		assert.ok(types.length >= 2, 'two types at least'); const keep = types.find(t => t.code === lo.typeCode), drop = types.find(t => t.code !== lo.typeCode);
		await click('Practitioners'); noError();
		const rowOfP = () => all(n => n.tagName === 'tr' && n.children.some(c => c.children.some(i => i.tagName === 'input' && i.value === me.name)))[0];
		const chip = (code) => all(n => n.tagName === 'button' && (n.className || '').includes('vp-typechip') && n.textContent === code).find(b => { let x = b; const r = rowOfP(); while (x && x !== r) { x = x.parentNode; } return !!x; });
		assert.equal(chip(drop.code).attrs['aria-pressed'], 'true', 'all types are on at first');
		fire(chip(drop.code), 'click'); await flush(); await click('Save'); noError();
		let saved = JSON.parse(stored.payload).practitioners.find(x => x.id === me.id);
		assert.ok(Array.isArray(saved.types) && !saved.types.includes(drop.id) && saved.types.includes(keep.id), 'switched off and saved');
		assert.equal(chip(drop.code).attrs['aria-pressed'], 'false');
		// the pattern offers only the practitioner's types
		await click('Weekly pattern'); await click('Pattern'); const ps = all(n => n.tagName === 'select'); ps[0].value = me.id; fire(ps[0], 'change'); await flush();
		const picks = () => all(n => n.tagName === 'button' && (n.className || '').includes('vp-typepick')).map(b => b.textContent);
		assert.ok(picks().some(t => t.includes(keep.code)) && !picks().some(t => t.startsWith(drop.code + ' ')), 'only offered types to draw with: ' + picks().join('|'));
		// the waiting list form follows the chosen practitioner; "any practitioner" has all types
		await click('Waiting list'); await setVal(byId('vp-wl-for'), me.id);
		const opts = () => byId('vp-wl-type').children.map(o => o.value);
		assert.ok(opts().includes(keep.id) && !opts().includes(drop.id), 'form: offered types only'); await setVal(byId('vp-wl-for'), '*'); assert.ok(opts().includes(drop.id), 'any practitioner: all types');
		// a new type is offered by nobody until it is switched on
		await click('Appointment types'); await click('Add type'); const codes = all(n => n.tagName === 'input' && n.value === 'NEU'); await setVal(codes[codes.length - 1], 'NEU1');
		await click('Save'); noError(); const cfg1 = JSON.parse(stored.payload), neu = cfg1.types.find(t => t.code === 'NEU1');
		assert.ok(neu && cfg1.practitioners.every(x => Array.isArray(x.types) && !x.types.includes(neu.id)), 'new type: on nobody');
	}
	// ----- 0.5.34: no doubles, expired entries close, moves and types checked, removals, cancellations to the waiting list -----
	{
		const dNow = new Date(Date.now()), today = C.ymd(dNow.getFullYear(), dNow.getMonth() + 1, dNow.getDate());
		const cfgA = JSON.parse(stored.payload), wlHrefA = cals.find(c => c.key === cfgA.waitlist).href, todos = () => Object.keys(events).filter(h => h.startsWith(wlHrefA)).map(h => [h, C.todoToObj(C.parseIcs(events[h].ics, 'VTODO')[0])]);
		const meP = cfgA.practitioners.find(x => x.id === lo.practId), zwei = cfgA.practitioners.find(x => x.id !== lo.practId);
		const wlRowsA = () => all(n => n.tagName === 'tr' && n.parentNode && n.parentNode.tagName === 'tbody' && n.parentNode.parentNode.className === 'vp-table vp-cards');
		await click('Waiting list'); byId('vp-wl-pract').value = '+all'; fire(byId('vp-wl-pract'), 'change'); await flush(); noError();
		// a double is refused
		const nT = todos().length; await setVal(byId('vp-wl-for'), lo.practId); byId('vp-wl-type').value = tid(lo.typeCode); fire(byId('vp-wl-type'), 'change');
		await setVal(byId('vp-wl-person'), 'leer'); await setVal(byId('vp-wl-first'), 'Lea'); await setVal(byId('vp-wl-phone'), '0170 1112223'); await setVal(byId('vp-wl-from'), today); await setVal(byId('vp-wl-to'), C.addDays(today, 20));
		await click('Add'); assert.ok(/Lea Leer is already on the waiting list/.test(noteText()), noteText()); assert.equal(todos().length, nT, 'nothing added');
		// an entry whose latest date has passed closes when the list is opened
		const exp = { uid: 'vpw-exp1', status: 'wait', practId: '', typeCode: lo.typeCode, from: '2026-01-01', to: C.addDays(today, -1), created: new Date('2026-01-01T08:00:00Z'), person: 'Ab', firstName: 'Alma', phone: '0151 5550120', email: '', note: '', declined: [] };
		events[wlHrefA + 'exp1.ics'] = { etag: '"e1"', ics: C.buildTodo(exp) };
		await click('Waiting list'); noError(); assert.equal(todos().find(([, w]) => w.uid === 'vpw-exp1')[1].status, 'gone', 'closed, not deleted'); assert.equal(logEntries[0].action, 'waitExpire');
		assert.ok(!wlRowsA().some(r => r.textContent.includes('Alma Ab')), 'gone from the list');
		// moving offers only practitioners with the type; a practitioner without it gets a warning
		const zw = UI.state().cfg.practitioners.find(x => x.id === zwei.id), keepT = UI.state().cfg.types.find(t => t.code === lo.typeCode);
		zw.types = UI.state().cfg.types.map(t => t.id).filter(id => id !== keepT.id);
		await click('Show waiting list'); const leaSel = wlRowsA().find(r => r.textContent.includes('Lea Leer')).children[2].children[0];
		assert.ok(!leaSel.children.some(o => o.value === zwei.id), 'not offered: not a choice'); assert.ok(leaSel.children.some(o => o.value === '*'));
		const leaH = todos().find(([, w]) => w.person === 'Leer')[0]; events[leaH].ics = events[leaH].ics.replace(/X-VISITPLAN-PRACTITIONER:[^\r]*\r\n/, '').replace('END:VTODO', 'X-VISITPLAN-PRACTITIONER:' + zwei.id + '\r\nEND:VTODO');
		await click('Show waiting list'); assert.ok(wlRowsA().find(r => r.textContent.includes('Lea Leer')).textContent.includes('does not offer ' + lo.typeCode), 'warned');
		// removing a practitioner: their people go to any practitioner
		await click('Practitioners'); const zRow = all(n => n.tagName === 'tr' && n.children.some(c => c.children.some(i => i.tagName === 'input' && i.value === zwei.name)))[0];
		fire(zRow.children[zRow.children.length - 1].children[0], 'click'); await flush(); noError();
		assert.ok(!/X-VISITPLAN-PRACTITIONER/.test(events[leaH].ics), 'moved to any practitioner'); assert.ok(/now take any practitioner/.test(noteText()));
		await click('Save'); noError(); assert.ok(!JSON.parse(stored.payload).practitioners.some(x => x.id === zwei.id), 'removed on saving');
		// a type with people waiting cannot be removed
		const neuT = UI.state().cfg.types.find(t => t.code === 'NEU1');
		events[wlHrefA + 'neu.ics'] = { etag: '"n1"', ics: C.buildTodo(Object.assign({}, exp, { uid: 'vpw-neu1', typeCode: 'NEU1', to: C.addDays(today, 30), person: 'Neu', firstName: 'Nora', phone: '0151 5550121' })) };
		await click('Appointment types'); const neuRow = all(n => n.tagName === 'tr' && n.children.some(c => c.children.some(i => i.tagName === 'input' && i.value === 'NEU1')))[0];
		fire(neuRow.children[neuRow.children.length - 1].children.find(b => b.textContent.trim() === 'Remove'), 'click'); await flush(); assert.ok(/1 people on the waiting list wait for NEU1/.test(noteText()), noteText()); assert.ok(UI.state().cfg.types.includes(neuT), 'still there');
		// a patient whose appointment the practice cancels goes on the waiting list, once
		const bk = Object.keys(events).filter(h => /BEGIN:VEVENT/.test(events[h].ics)).map(h => [h, objOf(h)]).find(([, o]) => o && o.kind === 'slot' && o.state === 'booked' && o.practId === lo.practId && o.start.getTime() > Date.now() && o.person && o.firstName && !/Leer|Such/.test(o.person));
		assert.ok(bk, 'a booked slot'); await click('Slots'); await setVal(inputsOf('date')[0], bk[1].date); await setVal(inputsOf('date')[1], bk[1].date); await click('Show slots'); noError();
		const bRow = () => all(n => n.tagName === 'tr' && n.textContent.includes(C.fullName(bk[1])))[0];
		fire(bRow().children[bRow().children.length - 1].children.find(b => b.textContent.trim() === 'Mark for cancellation'), 'click'); await flush(); noError();
		fire(bRow().children[bRow().children.length - 1].children.find(b => b.textContent.trim() === 'Put on the waiting list'), 'click'); await flush(); noError();
		const fromC = todos().find(([, w]) => w.person === bk[1].person && w.firstName === bk[1].firstName && w.status === 'wait');
		assert.ok(fromC, 'on the waiting list'); assert.ok(fromC[1].urgent); assert.equal(fromC[1].practId, lo.practId); assert.equal(fromC[1].typeCode, bk[1].typeCode); assert.ok(/cancelled by the practice/.test(fromC[1].note));
		assert.equal(logEntries[0].action, 'waitFromCancel'); assert.ok(!JSON.stringify(logEntries[0]).includes(bk[1].person), 'no names in the log');
		fire(bRow().children[bRow().children.length - 1].children.find(b => b.textContent.trim() === 'Put on the waiting list'), 'click'); await flush();
		assert.ok(/1 were on it already/.test(noteText()), noteText()); assert.equal(todos().filter(([, w]) => w.person === bk[1].person && w.firstName === bk[1].firstName && w.status === 'wait').length, 1, 'once');
	}
	// ----- 0.5.35: follow-ups, chains with overbooking, undo; delays in the planning data -----
	{
		const slotsNow = () => Object.keys(events).filter(h => /BEGIN:VEVENT/.test(events[h].ics)).map(h => [h, objOf(h)]).filter(([, o]) => o && o.kind === 'slot');
		const freeL = slotsNow().filter(([, o]) => o.state === 'free' && o.practId === lo.practId && o.typeCode === lo.typeCode && o.start.getTime() > Date.now() + 86400000).sort((x, y) => x[1].start - y[1].start);
		const [oH, oS] = freeL[0]; const oDay = freeL.filter(([, o]) => o.date === oS.date).length;
		// someone books the first of them in the Calendar app
		events[oH] = { etag: '"o1"', ics: C.buildIcs(Object.assign({}, oS, { state: 'booked', person: 'Kette', firstName: 'Klara', phone: '0151 5550130', email: 'klara@example.org' })) };
		// a chain: start, +7 days ±3, +7 days ±0
		await click('Appointment types'); await click('Add chain'); noError();
		const chCard = () => byId('vp-chains'), inCh = (pred) => all(n => pred(n) && (() => { let x = n; while (x && x !== chCard()) { x = x.parentNode; } return !!x; })());
		await setVal(inCh(n => n.tagName === 'input' && n.attrs['aria-label'] === 'Name of the chain').pop(), 'Kontrollen');
		for (const sel of inCh(n => n.tagName === 'select')) { sel.value = tid(lo.typeCode); fire(sel, 'change'); }
		await setVal(inCh(n => n.tagName === 'input' && n.attrs['aria-label'] === 'Days after the step before 2')[0], '7');
		fire(inCh(n => n.tagName === 'button' && n.textContent === 'Add step')[0], 'click'); await flush();
		await setVal(inCh(n => n.tagName === 'input' && n.attrs['aria-label'] === 'Days after the step before 3')[0], '7'); await setVal(inCh(n => n.tagName === 'input' && n.attrs['aria-label'] === '± days 3')[0], '0');
		fire(inCh(n => n.tagName === 'button' && n.textContent === 'Save')[0], 'click'); await flush(); noError();
		const chain = JSON.parse(stored.payload).chains[0]; assert.equal(chain.name, 'Kontrollen'); assert.deepEqual(chain.steps.map(x => x.afterDays), [0, 7, 7]);
		// plan the chain from the booked appointment: step 2 a free slot, step 3 overbooked
		await click('Slots'); await setVal(inputsOf('date')[0], oS.date); await setVal(inputsOf('date')[1], oS.date); await click('Show slots'); noError();
		const kRow = () => all(n => n.tagName === 'tr' && n.textContent.includes('Klara Kette'))[0];
		fire(kRow().children[kRow().children.length - 1].children.find(b => b.textContent.trim() === 'Plan a chain'), 'click'); await flush();
		await click('Plan'); noError(); const cRows = () => byId('vp-chain').children[1].children; assert.equal(cRows().length, 2, 'two further steps');
		const s2 = UI.state().slots.plan.steps[0]; assert.ok(s2.cands.length && s2.pick === s2.cands[0].uid, 'nearest free slot proposed');
		assert.ok(Math.abs(Date.parse(s2.cands[0].date) - Date.parse(C.addDays(oS.date, 7))) <= 3 * 86400000, 'within the tolerance');
		const sel3 = cRows()[1].children[3].children[0]; sel3.value = 'over'; fire(sel3, 'change'); await flush();
		const ob = cRows()[1].children[3].children[1].children; await setVal(ob[1], '07:05');
		const nEv = Object.keys(events).length; await click('Book all'); noError();
		const stepOf = (uid) => slotsNow().find(([, o]) => o.uid === uid);
		const kId = objOf(oH).chain; assert.ok(kId, 'the first appointment joins the chain'); assert.equal(objOf(oH).step, 1);
		const b2 = stepOf(s2.pick)[1]; assert.equal(b2.state, 'booked'); assert.equal(b2.person, 'Kette'); assert.equal(b2.chain, kId); assert.equal(b2.step, 2);
		assert.equal(Object.keys(events).length, nEv + 1, 'one appointment created for the overbooking');
		const b3 = slotsNow().find(([, o]) => o.chain === kId && o.step === 3)[1]; assert.equal(b3.startMin, 7 * 60 + 5); assert.equal(b3.note, 'Overbooked'); assert.equal(b3.date, C.addDays(b2.date, 7));
		assert.equal(logEntries[0].action, 'chainBook'); assert.ok(!JSON.stringify(logEntries[0]).includes('Kette'), 'no names in the log');
		// undo: the free slot is free again, the overbooked one is gone, the first appointment leaves the chain
		await click('Log'); await click('Undo', 0); noError();
		assert.equal(stepOf(s2.pick)[1].state, 'free'); assert.ok(!slotsNow().some(([, o]) => o.uid === b3.uid), 'overbooked appointment removed'); assert.ok(!objOf(oH).chain, 'out of the chain');
		assert.equal(objOf(oH).person, 'Kette', 'the first appointment stays booked');
		// a follow-up in one week
		await click('Slots'); await click('Show slots'); fire(kRow().children[kRow().children.length - 1].children.find(b => b.textContent.trim() === 'Follow-up'), 'click'); await flush();
		const inPlan = (pred) => all(n => pred(n) && (() => { let x = n; while (x && x !== byId('vp-plan-card')) { x = x.parentNode; } return !!x; })());
		await setVal(inPlan(n => n.tagName === 'input' && n.attrs.type === 'number')[0], '1'); const unit = inPlan(n => n.tagName === 'select')[0]; unit.value = 'w'; fire(unit, 'change');
		await click('Search'); noError(); const fRows = byId('vp-follow').children[1].children; assert.ok(fRows.length > 0, 'free slots around the target');
		const fFirst = UI.state().slots.plan.rows[0]; fire(fRows[0].children[3].children[0], 'click'); await flush(); noError();
		assert.equal(stepOf(fFirst.uid)[1].person, 'Kette'); assert.equal(logEntries[0].action, 'followUp');
		// a delay today goes into the planning data
		await click('Report a delay'); const dSel = all(n => n.tagName === 'select' && (() => { let x = n; while (x && x !== byId('vp-delay')) { x = x.parentNode; } return !!x; })())[0];
		dSel.value = '30'; fire(dSel, 'change'); await flush(); noError();
		const dl = JSON.parse(stored.payload).delays; assert.equal(dl.length, 1); assert.equal(dl[0].minutes, 30); assert.ok(/\+30 min/.test(byId('vp-delay').textContent));
		assert.equal(JSON.parse(stored.payload).settings.delayNoticeFrom, 15, 'notice from 15 minutes by default');
		dSel.value = '0'; fire(dSel, 'change'); await flush(); assert.equal(JSON.parse(stored.payload).delays.length, 0, 'lifted');
	}
	// ----- 0.5.36: short codes keep lower case; the same code in other case counts as used twice -----
	{
		await click('Appointment types'); const codeIn = () => all(n => n.tagName === 'input' && n.attrs['aria-label'] === 'Short code');
		const neu = codeIn().find(n => n.value === 'NEU1'); await setVal(neu, 'Neu1'); assert.equal(codeIn().find(n => n.value === 'Neu1').value, 'Neu1', 'lower case stays');
		await setVal(codeIn().find(n => n.value === 'Neu1'), lo.typeCode.toLowerCase()); await click('Save'); assert.ok(/is used twice/.test(noteText()), noteText());
		await setVal(codeIn().find(n => n.value === lo.typeCode.toLowerCase()), 'Neu1'); await click('Save'); noError();
		assert.ok(JSON.parse(stored.payload).types.some(t => t.code === 'Neu1'), 'saved in lower case');
	}
	// ----- 0.5.37: own durations per practitioner -----
	{
		const me = JSON.parse(stored.payload).practitioners.find(x => x.id === lo.practId), keepT = JSON.parse(stored.payload).types.find(t => t.code === lo.typeCode);
		await click('Practitioners'); const pRow = () => all(n => n.tagName === 'tr' && n.children.some(c => c.children.some(i => i.tagName === 'input' && i.value === me.name)))[0];
		const inRow = (pred) => all(n => pred(n) && (() => { let x = n; while (x && x !== pRow()) { x = x.parentNode; } return !!x; })());
		const ownBtn = () => inRow(n => n.tagName === 'button' && /^Own colours and durations/.test(n.textContent))[0];
		if (ownBtn().attrs['aria-expanded'] !== 'true') { fire(ownBtn(), 'click'); await flush(); }
		const durIn = () => inRow(n => n.tagName === 'input' && n.attrs['aria-label'] === 'Own duration for ' + lo.typeCode + ' in minutes')[0];
		assert.equal(durIn().attrs.placeholder, String(keepT.duration), 'the type\'s duration as a hint'); await setVal(durIn(), '45'); await click('Save'); noError();
		assert.equal(JSON.parse(stored.payload).practitioners.find(x => x.id === me.id).durations[keepT.id], 45, 'saved');
		assert.ok(/Own colours and durations \(\d+\)/.test(inRow(n => n.tagName === 'button' && /^Own colours and durations/.test(n.textContent))[0].textContent), 'counted');
		await setVal(durIn(), ''); await click('Save'); noError(); assert.ok(!(keepT.id in JSON.parse(stored.payload).practitioners.find(x => x.id === me.id).durations), 'empty: the type\'s again');
	}
	// ----- 0.5.38: a changed pattern rolled out without replacing warns about the free slots that stay -----
	{
		await click('Weekly pattern'); await setVal(inputsOf('date')[0], '2027-09-06'); await setVal(inputsOf('date')[1], '2027-09-10');
		const box = () => inputsOf('checkbox')[0], t0 = () => inputsOf('time')[0], was = t0().value, made = () => +(rootEl.textContent.match(/(\d+)slots will be created/) || [0, 0])[1];
		await setVal(box(), true); await click('Preview'); noError(); assert.ok(!document.getElementById('vp-stale'), 'replacing: nothing stays');
		const n1 = made(); assert.ok(n1 > 0, 'the week gets slots'); await click('Roll out now'); noError();
		await setVal(t0(), was.slice(0, 3) + (was.slice(3) === '05' ? '10' : '05')); await setVal(box(), false); await click('Preview'); noError();
		assert.ok(document.getElementById('vp-stale'), 'free slots of the old pattern are named'); assert.ok(/free slots in this period do not fit the pattern/.test(document.getElementById('vp-stale').textContent));
		await setVal(box(), true); await click('Preview'); noError(); assert.ok(!document.getElementById('vp-stale')); assert.ok(rootEl.textContent.includes(n1 + 'free slots will be replaced'), 'with the box ticked the old ones go');
		await setVal(t0(), was);
	}
	// ----- 0.5.39: tool "Change type" in the pattern: drag across blocks, they get the chosen type, times stay -----
	{
		await click('Weekly pattern'); const S9 = globalThis.VisitPlan.ui.state(), P9 = S9.plan; if (P9.view !== 'pattern') { await click('Pattern'); }
		const pat9 = S9.cfg.patterns.find(x => x.id === P9.patternId), pr9 = S9.cfg.practitioners.find(x => x.id === pat9.practitionerId);
		const day = +pat9.blocks[0].weekday, mine = () => pat9.blocks.filter(b => +b.weekday === day && (+b.week || 1) === 1), before = mine().map(b => [b.start, b.end, b.typeId]);
		const other = S9.cfg.types.find(t => t.id !== before[0][2] && (!Array.isArray(pr9.types) || pr9.types.includes(t.id))); assert.ok(other, 'a second type the practitioner offers');
		await click('Change type'); assert.ok(rootEl.textContent.includes('Change to:')); P9.drawType = other.id;
		const colOf = () => all(n => n.attrs['data-day'] === String(day) && n.attrs['data-pract'] === pr9.id)[0], y9 = (min) => 100 + (min - 360) * 0.7, toMin = (v) => +v.slice(0, 2) * 60 + +v.slice(3);
		const lo9 = Math.min(...before.map(b => toMin(b[0]))), hi9 = Math.max(...before.map(b => toMin(b[1])));
		// start on the first block itself, end below the last one
		const blk9 = colOf().children.filter(c => /vp-block-move/.test(c.className))[0];
		fire2(blk9, 'pointerdown', { target: blk9, clientY: y9(lo9 + 1), button: 0 }); fire2(blk9, 'pointermove', { target: blk9, clientY: y9(hi9 - 1) }); fire2(blk9, 'pointerup', { target: blk9, clientY: y9(hi9 - 1) }); await flush(); noError();
		assert.ok(mine().every(b => b.typeId === other.id), 'every block of the day has the new type'); assert.deepEqual(mine().map(b => [b.start, b.end]), before.map(b => [b[0], b[1]]), 'times and lengths stay'); assert.equal(mine().length, before.length, 'no block added');
		assert.ok(/Type .+ set for \d+ block/.test(noteText()));
		// a click on one block changes just that one; moving is off while the tool is chosen
		P9.drawType = before[0][2]; await click('Change type'); const one = colOf().children.filter(c => /vp-block-move/.test(c.className))[0];
		fire2(one, 'pointerdown', { target: one, clientY: y9(toMin(mine()[0].start) + 2), button: 0 }); fire2(one, 'pointerup', { target: one, clientY: y9(toMin(mine()[0].start) + 2) }); await flush();
		assert.equal(mine().filter(b => b.typeId === before[0][2]).length >= 1, true); assert.deepEqual(mine().map(b => [b.start, b.end]), before.map(b => [b[0], b[1]]));
		mine().forEach((b, i) => { b.typeId = before[i][2]; }); await click('Move and add'); assert.ok(rootEl.textContent.includes('Draw with:'));
	}
	// ----- 0.5.40: minutes at the end of a block that no slot fills are shown -----
	{
		await click('Weekly pattern'); const S10 = globalThis.VisitPlan.ui.state(), pat10 = S10.cfg.patterns.find(x => x.id === S10.plan.patternId), b10 = pat10.blocks.find(b => (+b.week || 1) === 1);
		const t10 = S10.cfg.types.find(t => t.id === b10.typeId), keep = [b10.start, b10.end, t10.duration], pr10 = S10.cfg.practitioners.find(x => x.id === pat10.practitionerId), own10 = (pr10.durations || {})[t10.id];
		if (pr10.durations) { delete pr10.durations[t10.id]; } t10.duration = 25; b10.start = '08:00'; b10.end = '09:00'; await click('Weekly pattern');
		assert.ok(all(n => /vp-block-rest/.test(n.className)).some(n => n.textContent.includes('10 left')), '60 minutes of 25: two slots, 10 left, on the block');
		const rests = () => all(n => n.tagName === 'td' && /vp-rest/.test(n.className) && /min left/.test(n.textContent)).length, r1 = rests();
		assert.ok(all(n => n.tagName === 'td' && /vp-rest/.test(n.className)).some(n => n.textContent === '2 · 10 min left'), 'and in the table');
		b10.end = '08:50'; await click('Weekly pattern'); assert.equal(rests(), r1 - 1, 'a block that fits has no rest');
		b10.start = keep[0]; b10.end = keep[1]; t10.duration = keep[2]; if (own10) { pr10.durations[t10.id] = own10; } await click('Weekly pattern');
	}
	// ----- 0.5.41: a click with "Change type" changes exactly the block clicked, not the neighbour the hand slips into -----
	{
		await click('Weekly pattern'); const S11 = globalThis.VisitPlan.ui.state(), P11 = S11.plan; if (P11.view !== 'pattern') { await click('Pattern'); } const pat11 = S11.cfg.patterns.find(x => x.id === P11.patternId), pr11 = S11.cfg.practitioners.find(x => x.id === pat11.practitionerId);
		const had11 = pr11.types; delete pr11.types; const ok11 = S11.cfg.types; assert.ok(ok11.length >= 3, 'three types to tell apart: ' + ok11.length);
		const A = { id: 'tA', weekday: 6, start: '15:00', end: '15:30', typeId: ok11[0].id, week: 1 }, B = { id: 'tB', weekday: 6, start: '15:30', end: '16:00', typeId: ok11[0].id, week: 1 }; pat11.blocks.push(A, B);
		await click('Change type'); const y11 = (min) => 100 + (min - 360) * 0.7, el11 = (i) => all(n => n.attrs['data-day'] === '6' && n.attrs['data-pract'] === pr11.id)[0].children.filter(c => /vp-block-move/.test(c.className)).slice(-2)[i];
		// click A near its lower edge, the hand slips 3 px down into B's time
		P11.drawType = ok11[1].id; fire2(el11(0), 'pointerdown', { target: el11(0), clientY: y11(929), button: 0 }); fire2(el11(0), 'pointerup', { target: el11(0), clientY: y11(929) + 3 }); await flush(); noError();
		assert.equal(A.typeId, ok11[1].id, 'the clicked block changed'); assert.equal(B.typeId, ok11[0].id, 'its neighbour did not');
		// then B gets a third type; A, changed before, keeps its own
		P11.drawType = ok11[2].id; fire2(el11(1), 'pointerdown', { target: el11(1), clientY: y11(931), button: 0 }); fire2(el11(1), 'pointerup', { target: el11(1), clientY: y11(931) - 3 }); await flush();
		assert.equal(B.typeId, ok11[2].id); assert.equal(A.typeId, ok11[1].id, 'the block changed before is left alone');
		// a drag that only touches the edge of A changes B alone; a drag across both middles changes both
		P11.drawType = ok11[0].id; fire2(el11(1), 'pointerdown', { target: el11(1), clientY: y11(955), button: 0 }); fire2(el11(1), 'pointerup', { target: el11(1), clientY: y11(922) }); await flush();
		assert.equal(B.typeId, ok11[0].id); assert.equal(A.typeId, ok11[1].id, 'touching an edge is not enough');
		P11.drawType = ok11[2].id; fire2(el11(1), 'pointerdown', { target: el11(1), clientY: y11(955), button: 0 }); fire2(el11(1), 'pointerup', { target: el11(1), clientY: y11(905) }); await flush();
		assert.equal(A.typeId, ok11[2].id); assert.equal(B.typeId, ok11[2].id, 'a drag across both changes both');
		pat11.blocks = pat11.blocks.filter(x => x !== A && x !== B); if (had11) { pr11.types = had11; } await click('Move and add');
	}
	console.log('ui smoke test passed (' + writes + ' calendar writes, ' + Object.keys(events).length + ' entries)');
})().catch(e => { console.error('FAILED:', e.message, String(e.stack).split('\n').slice(1, 3).join(' ')); process.exit(1); });
