// Run with: node tests/core.test.js
require('../src/core.js');
const C = globalThis.VisitPlan.core;
const assert = require('assert');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

const NW = { country: 'DE', region: 'NW', tz: 'Europe/Berlin', holidayOverrides: {}, closedDays: [] };
ok('easter', () => { assert.equal(C.easter(2027), '2027-03-28'); assert.equal(C.easter(2026), '2026-04-05'); assert.equal(C.easter(2025), '2025-04-20'); assert.equal(C.easter(2038), '2038-04-25'); });
ok('weekday', () => { assert.equal(C.weekday('2027-05-06'), 4); assert.equal(C.weekday('2026-11-28'), 6); assert.equal(C.weekday('2027-03-28'), 7); });
ok('holidays NW 2027', () => {
	const h = C.holidaysFor(2027, NW).filter(x => x.active).map(x => x.key + '@' + x.date);
	assert.deepEqual(h, ['newyear@2027-01-01', 'goodfriday@2027-03-26', 'eastermonday@2027-03-29', 'labour@2027-05-01', 'ascension@2027-05-06', 'whitmonday@2027-05-17',
		'corpuschristi@2027-05-27', 'germanunity@2027-10-03', 'allsaints@2027-11-01', 'christmas@2027-12-25', 'ststephen@2027-12-26']);
});
ok('holidays by region', () => {
	const keys = (s) => C.holidaysFor(2027, Object.assign({}, NW, s)).filter(x => x.active).map(x => x.key);
	assert.ok(keys({ region: 'SN' }).includes('repentance')); assert.ok(!keys({ region: 'SN' }).includes('corpuschristi'));
	assert.equal(C.holidaysFor(2027, Object.assign({}, NW, { region: 'SN' })).find(x => x.key === 'repentance').date, '2027-11-17');
	assert.ok(keys({ region: 'BE' }).includes('womensday')); assert.ok(keys({ region: 'HH' }).includes('reformation'));
	assert.ok(keys({ country: 'AT', region: 'AT' }).includes('austrianational')); assert.ok(!keys({ country: 'AT', region: 'AT' }).includes('goodfriday'));
	assert.ok(keys({ country: 'CH', region: 'ZH' }).includes('swissnational')); assert.ok(keys({ country: 'CH', region: 'ZH' }).includes('goodfriday'));
	assert.ok(!keys({ country: 'CH', region: 'TI' }).includes('goodfriday'));
	assert.ok(keys({ region: 'NW', holidayOverrides: { corpuschristi: false } }).indexOf('corpuschristi') < 0);
});
ok('bridge days NW 2027', () => { assert.deepEqual(C.bridgeDays(2027, NW).map(b => b.date), ['2027-05-07', '2027-05-28']); });
ok('time zones', () => {
	assert.equal(C.zonedToUtc('2027-06-14', 8 * 60 + 20, 'Europe/Berlin').toISOString(), '2027-06-14T06:20:00.000Z');
	assert.equal(C.zonedToUtc('2027-01-14', 8 * 60 + 20, 'Europe/Berlin').toISOString(), '2027-01-14T07:20:00.000Z');
	assert.equal(C.zonedToUtc('2027-03-28', 9 * 60, 'Europe/Berlin').toISOString(), '2027-03-28T07:00:00.000Z');
	assert.deepEqual(C.utcToZoned(new Date('2027-06-14T06:20:00Z'), 'Europe/Berlin'), { date: '2027-06-14', min: 500 });
	assert.deepEqual(C.utcToZoned(new Date('2027-12-31T23:30:00Z'), 'Europe/Vienna'), { date: '2028-01-01', min: 30 });
});
const cfg = { settings: Object.assign({}, NW, { closedDays: [{ date: '2027-05-07', label: 'Bridge' }, { date: '2027-05-28', label: 'Bridge' }] }),
	types: [{ id: 'kg', code: 'KG', duration: 20 }, { id: 'mt', code: 'MT', duration: 30 }, { id: 'eb', code: 'EB', duration: 60 }],
	vacations: [{ id: 'v1', practitionerId: 'p1', from: '2027-06-14', to: '2027-06-18' }] };
const pattern = { id: 'pat', practitionerId: 'p1', blocks: [
	{ weekday: 1, start: '08:00', end: '12:00', typeId: 'kg' }, { weekday: 1, start: '14:00', end: '17:00', typeId: 'mt' },
	{ weekday: 2, start: '08:00', end: '12:00', typeId: 'kg' }, { weekday: 2, start: '13:00', end: '16:00', typeId: 'eb' },
	{ weekday: 3, start: '08:00', end: '12:00', typeId: 'mt' },
	{ weekday: 4, start: '08:00', end: '12:00', typeId: 'kg' }, { weekday: 4, start: '14:00', end: '18:00', typeId: 'kg' },
	{ weekday: 5, start: '08:00', end: '12:00', typeId: 'kg' }] };
ok('rollout matches the mockup example (834 slots)', () => {
	const r = C.planRollout(cfg, pattern, '2027-04-01', '2027-06-30');
	assert.equal(r.slots.length, 834);
	assert.equal(r.skipped.filter(s => s.kind === 'holiday').length, 3);
	assert.equal(r.skipped.filter(s => s.kind === 'closed').length, 2);
	assert.equal(r.skipped.filter(s => s.kind === 'vacation').length, 5);
	const other = C.planRollout(cfg, Object.assign({}, pattern, { practitionerId: 'p2' }), '2027-04-01', '2027-06-30');
	assert.equal(other.slots.length, 834 + 77);
});
ok('own durations of a practitioner cut the slots of the pattern', () => {
	const c2 = Object.assign({}, cfg, { practitioners: [{ id: 'p1', durations: { kg: 30 } }, { id: 'p2', durations: { kg: 0 } }] });
	assert.equal(C.durationFor(c2, cfg.types[0], 'p1'), 30); assert.equal(C.durationFor(c2, cfg.types[0], 'p2'), 20, '0 means the type'); assert.equal(C.durationFor(c2, cfg.types[1], 'p1'), 30);
	const r = C.planRollout(c2, pattern, '2027-04-12', '2027-04-12');
	assert.equal(r.slots.filter(x => x.typeId === 'kg').length, 8, 'Monday 08-12 in 30 minutes: 8 instead of 12');
	assert.ok(r.slots.filter(x => x.typeId === 'kg').every(x => x.endMin - x.startMin === 30));
});
ok('wiki links for Collectives: absolute, by title', () => {
	const W = require('../tools/wiki.js'), t = W.parseCollective('https://cloud.example.org/index.php/apps/collectives/VisitPlan-5/1-termin-belegen-12');
	assert.deepEqual(t, { base: '/index.php/apps/collectives', collective: 'VisitPlan-5' });
	const md = '[a](11%20Nachr%C3%BCckliste.md) [b](Readme.md) [c](https://x.org/a.md) [d](2%20X.md#h-schritt)';
	assert.equal(W.convertLinks(md, t, ['11 Nachrückliste', '2 X']), '[a](/index.php/apps/collectives/VisitPlan-5/11%20Nachr%C3%BCckliste) [b](/index.php/apps/collectives/VisitPlan-5) [c](https://x.org/a.md) [d](/index.php/apps/collectives/VisitPlan-5/2%20X#h-schritt)');
	assert.equal(W.pageHref(Object.assign({ parent: 'Visit Plan' }, t), '1 A'), '/index.php/apps/collectives/VisitPlan-5/Visit%20Plan/1%20A');
	assert.throws(() => W.convertLinks('[x](Gone.md)', t, []), /does not exist/);
	const fs = require('fs'); fs.readdirSync(__dirname + '/../docs/wiki/de').forEach(f => W.convertLinks(fs.readFileSync(__dirname + '/../docs/wiki/de/' + f, 'utf8'), t, fs.readdirSync(__dirname + '/../docs/wiki/de').map(x => x.replace(/\.md$/, ''))));
});
ok('ics roundtrip', () => {
	const ev = { uid: 'vp-abc', kind: 'slot', state: 'booked', typeCode: 'KG', paid: true, colorHex: '#BFE3C6', practId: 'p1',
		person: 'Muster; Dr., Jr.', firstName: 'Erika', email: 'erika@example.org', phone: '0221 5550101', sms: true, notes: 'Zeile 1\nZeile 2 mit sehr langem Text äöü '.repeat(4).trim(),
		start: C.zonedToUtc('2027-06-14', 500, 'Europe/Berlin'), end: C.zonedToUtc('2027-06-14', 520, 'Europe/Berlin') };
	const ics = C.buildIcs(ev, 'ABSAGEN', new Date('2026-11-28T12:00:00Z'));
	assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l, 'utf8') <= 75), 'line length');
	assert.ok(ics.includes('DTSTART:20270614T062000Z')); assert.ok(/\r\nCOLOR:[a-z]+\r\n/.test(ics));
	const back = C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin');
	['uid', 'kind', 'state', 'typeCode', 'paid', 'colorHex', 'practId', 'person', 'firstName', 'email', 'phone', 'sms', 'notes'].forEach(k => assert.deepEqual(back[k], ev[k], k));
	assert.equal(back.dirty, false); assert.ok(back.description.startsWith('Name: Muster; Dr., Jr.\nVorname: Erika\nE-Mail: erika@example.org\nTelefon: 0221 5550101\nSMS-Erinnerung: ja\nAnmerkung: \n\nZeile 1'));
	assert.equal(back.date, '2027-06-14'); assert.equal(back.startMin, 500); assert.equal(back.endMin, 520);
	assert.equal(back.label, 'KG: Erika Muster; Dr., Jr.');
	assert.equal(C.summaryFor(Object.assign({}, ev, { state: 'cancel' }), 'ABSAGEN'), 'ABSAGEN \u00B7 KG: Erika Muster; Dr., Jr.');
	assert.equal(C.summaryFor(Object.assign({}, ev, { state: 'free' }), 'ABSAGEN'), 'KG');
});
ok('ics all-day and TZID input', () => {
	const ics = C.buildIcs({ uid: 'vp-vac', kind: 'vacation', label: 'Urlaub', practId: 'p1', ref: 'v1', date: '2027-06-14', endDate: '2027-06-18' }, 'X');
	assert.ok(ics.includes('DTSTART;VALUE=DATE:20270614')); assert.ok(ics.includes('DTEND;VALUE=DATE:20270619'));
	const b = C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin'); assert.equal(b.date, '2027-06-14'); assert.equal(b.endDate, '2027-06-18'); assert.equal(b.ref, 'v1');
	const tz = 'BEGIN:VEVENT\r\nUID:x\r\nDTSTART;TZID=Europe/Berlin:20270614T082000\r\nDTEND;TZID=Europe/Berlin:20270614T084000\r\nX-VISITPLAN-KIND:slot\r\nX-VISITPLAN-TYPE:KG\r\nEND:VEVENT';
	const o = C.eventToObj(C.parseIcs(tz)[0], 'Europe/Berlin'); assert.equal(o.start.toISOString(), '2027-06-14T06:20:00.000Z'); assert.equal(o.state, 'free');
	assert.equal(C.eventToObj(C.parseIcs('BEGIN:VEVENT\r\nUID:y\r\nDTSTART:20270614T062000Z\r\nSUMMARY:privat\r\nEND:VEVENT')[0], 'Europe/Berlin'), null);
});
ok('colours', () => {
	assert.equal(C.textColorFor('#BFE3C6'), '#1B1F24'); assert.equal(C.textColorFor('#1E6B41'), '#FFFFFF'); assert.equal(C.nearestColorName('#ff0101'), 'red'); assert.equal(C.PASTELS.length, 16);
	// every palette colour is its own name in the Calendar app, and all are light enough for dark text
	const names = C.PASTELS.map(p => C.nearestColorName(p[1])); assert.equal(new Set(names).size, 16, names.join()); C.PASTELS.forEach(p => assert.equal(C.textColorFor(p[1]), '#1B1F24', p[0]));
	assert.equal(C.nearestColorName('#F7EFA6'), C.nearestColorName('#DDEFA9'), 'the two old tones that looked alike in the calendar');
});
ok('timed vacation', () => {
	const c2 = Object.assign({}, cfg, { vacations: [{ id: 'v2', practitionerId: 'p1', from: '2027-04-12', to: '2027-04-13', allDay: false, fromMin: 12 * 60, toMin: 10 * 60 }] });
	assert.deepEqual(C.vacWindow(c2.vacations[0], '2027-04-12'), [720, 1440]); assert.deepEqual(C.vacWindow(c2.vacations[0], '2027-04-13'), [0, 600]); assert.equal(C.vacWindow(c2.vacations[0], '2027-04-14'), null);
	const r = C.planRollout(c2, pattern, '2027-04-12', '2027-04-13');
	// Monday: KG 8-12 stays (12), MT 14-17 dropped (6). Tuesday: KG before 10:00 dropped (6), 6 stay, EB 13-16 stays (3).
	assert.equal(r.slots.length, 12 + 6 + 3); assert.equal(r.partial, 12); assert.equal(r.skipped.length, 0);
});
ok('regroup', () => {
	const rows = [0, 1, 2, 3, 4].map(i => ({ date: '2027-04-05', startMin: 480 + i * 20, endMin: 500 + i * 20 })).concat([{ date: '2027-04-05', startMin: 840, endMin: 870 }, { date: '2027-04-06', startMin: 480, endMin: 500 }]);
	assert.deepEqual(C.regroup(rows, 30).map(x => x.date + '@' + x.startMin), ['2027-04-05@480', '2027-04-05@510', '2027-04-05@540', '2027-04-05@840']);
	assert.equal(C.regroup(rows, 60).length, 1);
});
ok('foreign busy times', () => {
	const ics = ['BEGIN:VEVENT', 'UID:a', 'DTSTART:20270705T060000Z', 'DTEND:20270705T070000Z', 'SUMMARY:Team', 'END:VEVENT',
		'BEGIN:VEVENT', 'UID:b', 'DTSTART;VALUE=DATE:20270705', 'SUMMARY:Geburtstag', 'END:VEVENT',
		'BEGIN:VEVENT', 'UID:c', 'DTSTART;TZID=Europe/Berlin:20270706T090000', 'DURATION:PT1H30M', 'END:VEVENT',
		'BEGIN:VEVENT', 'UID:d', 'DTSTART:20270707T060000Z', 'DTEND:20270707T070000Z', 'TRANSP:TRANSPARENT', 'END:VEVENT',
		'BEGIN:VEVENT', 'UID:e', 'DTSTART:20270707T060000Z', 'DTEND:20270707T070000Z', 'X-VISITPLAN-KIND:slot', 'END:VEVENT'].join('\r\n');
	const b = C.foreignBusy(C.parseIcs(ics), 'Europe/Berlin'); assert.equal(b.length, 2); assert.equal(b[0].label, 'Team');
	assert.equal(b[1].start.toISOString(), '2027-07-06T07:00:00.000Z'); assert.equal(b[1].end.toISOString(), '2027-07-06T08:30:00.000Z');
});
ok('timed non-slot entry and batch', () => {
	const ics = C.buildIcs({ uid: 'vp-v', kind: 'vacation', label: 'Urlaub', practId: 'p1', ref: 'v2', batch: 'b1', start: new Date('2027-04-12T10:00:00Z'), end: new Date('2027-04-13T08:00:00Z') }, 'X');
	assert.ok(ics.includes('DTSTART:20270412T100000Z')); assert.ok(!ics.includes('TRANSP'));
	const o = C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin'); assert.equal(o.batch, 'b1'); assert.equal(o.date, '2027-04-12'); assert.equal(o.endDate, '2027-04-13'); assert.equal(o.kind, 'vacation');
});
ok('person template in the description', () => {
	const free = { uid: 'vp-f', kind: 'slot', state: 'free', typeCode: 'KV', colorHex: '#DDEFA9', practId: 'p1', start: new Date('2027-01-04T07:00:00Z'), end: new Date('2027-01-04T07:15:00Z') };
	const ics = C.buildIcs(free, 'ABSAGEN');
	assert.ok(ics.replace(/\r\n /g, '').includes('DESCRIPTION:Name: \\nVorname: \\nE-Mail: \\nTelefon: \\nSMS-Erinnerung: nein\\nAnmerkung: '), 'empty template on a free slot');
	const a = C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin', 'ABSAGEN'); assert.equal(a.state, 'free'); assert.equal(a.dirty, false);
	// someone fills the template in the calendar app: hidden fields still say free
	const edited = ics.replace(/\r\n /g, '').replace('Name: \\nVorname: \\nE-Mail: \\nTelefon: \\nSMS-Erinnerung: nein\\nAnmerkung: ', 'Name: Probe\\nVorname: Jana\\nE-Mail: jana@example.org\\ntelefonnummer: 0151 5550103\\nSMS Reminder: Ja\\nAnmerkung: MA Sono\\n\\nBringt Überweisung mit');
	const b = C.eventToObj(C.parseIcs(edited)[0], 'Europe/Berlin', 'ABSAGEN');
	assert.equal(b.state, 'booked'); assert.equal(b.dirty, true); assert.equal(b.person, 'Probe'); assert.equal(b.firstName, 'Jana'); assert.equal(b.phone, '0151 5550103'); assert.equal(b.sms, true); assert.equal(b.note, 'MA Sono'); assert.equal(b.notes, 'Bringt Überweisung mit');
	const synced = C.buildIcs(b, 'ABSAGEN').replace(/\r\n /g, ''); assert.ok(synced.includes('SUMMARY:KV: Jana Probe\r\n') || /SUMMARY:KV: Jana Probe(\r|$)/m.test(synced)); assert.ok(synced.includes('X-VISITPLAN-STATE:booked')); assert.ok(synced.includes('X-VISITPLAN-SMS:1')); assert.ok(synced.includes('X-VISITPLAN-NOTE:MA Sono'));
	const c = C.eventToObj(C.parseIcs(synced)[0], 'Europe/Berlin', 'ABSAGEN'); assert.equal(c.dirty, false); assert.equal(c.notes, 'Bringt Überweisung mit'); assert.equal(c.note, 'MA Sono');
	C.setOptions({ noteInTitle: true }); assert.equal(C.summaryFor(c, 'ABSAGEN'), 'KV: Jana Probe; MA Sono'); C.setOptions({});
	// the name is cleared in the calendar app: the slot is free again
	const cleared = synced.replace('Name: Probe\\nVorname: Jana', 'Name: \\nVorname: ');
	const d = C.eventToObj(C.parseIcs(cleared)[0], 'Europe/Berlin', 'ABSAGEN'); assert.equal(d.state, 'free'); assert.equal(d.dirty, true); assert.equal(d.email, '');
	// entries written before the template existed are completed on the next sync
	const old = 'BEGIN:VEVENT\r\nUID:o\r\nDTSTART:20270104T070000Z\r\nDTEND:20270104T071500Z\r\nSUMMARY:KV \u00B7 Alt\r\nX-VISITPLAN-KIND:slot\r\nX-VISITPLAN-STATE:booked\r\nX-VISITPLAN-TYPE:KV\r\nX-VISITPLAN-PERSON:Alt\r\nEND:VEVENT';
	const e = C.eventToObj(C.parseIcs(old)[0], 'Europe/Berlin', 'ABSAGEN'); assert.equal(e.state, 'booked'); assert.equal(e.person, 'Alt'); assert.equal(e.dirty, true);
	// an entry with the template of 0.4 (no remark line) is completed as well
	const v04 = synced.replace('\\nAnmerkung: MA Sono', ''); const f = C.eventToObj(C.parseIcs(v04)[0], 'Europe/Berlin', 'ABSAGEN'); assert.equal(f.dirty, true); assert.equal(f.state, 'booked');
	assert.deepEqual(C.parseDescription('Hallo: Welt\nnur Text'), { found: false, fields: {}, notes: 'Hallo: Welt\nnur Text', link: false });
});
ok('alternating weeks', () => {
	const two = { cycle: 2, cycleStart: '2027-08-04' }; // a Wednesday: its week (2 to 8 August) is week 1
	assert.equal(C.mondayOf('2027-08-04'), '2027-08-02'); assert.equal(C.mondayOf('2027-08-08'), '2027-08-02'); assert.equal(C.mondayOf('2027-08-09'), '2027-08-09');
	assert.deepEqual(['2027-08-02', '2027-08-08', '2027-08-09', '2027-08-16', '2027-07-26', '2027-07-19'].map(d => C.cycleWeek(two, d)), [1, 1, 2, 1, 2, 1]);
	assert.equal(C.cycleWeek({ cycle: 1 }, '2027-08-09'), 1); assert.equal(C.cycleWeek({}, '2027-08-09'), 1); assert.equal(C.cycleLength({ cycle: 9 }), 4);
	// the rhythm does not break at the turn of 2026/2027, although 2026 has 53 calendar weeks
	const weeks = []; for (let d = '2026-12-07'; d <= '2027-01-25'; d = C.addDays(d, 7)) { weeks.push(C.cycleWeek({ cycle: 2, cycleStart: '2026-12-07' }, d)); }
	assert.deepEqual(weeks, [1, 2, 1, 2, 1, 2, 1, 2]);
	assert.deepEqual(['2027-08-02', '2027-08-09', '2027-08-16', '2027-08-23', '2027-08-30'].map(d => C.cycleWeek({ cycle: 3, cycleStart: '2027-08-02' }, d)), [1, 2, 3, 1, 2]);
	const pat = { practitionerId: 'p9', cycle: 2, cycleStart: '2027-08-02', blocks: [
		{ weekday: 1, start: '08:00', end: '12:00', typeId: 'kg', week: 1 }, { weekday: 6, start: '09:00', end: '11:00', typeId: 'eb', week: 2 }, { weekday: 3, start: '08:00', end: '09:00', typeId: 'mt' }] };
	const r = C.planRollout(cfg, pat, '2027-08-02', '2027-08-29');
	// weeks A, B, A, B: Monday KG (12) and Wednesday MT (2) in A; Saturday EB (2) in B
	assert.equal(r.slots.length, 2 * (12 + 2) + 2 * 2);
	assert.deepEqual([...new Set(r.slots.filter(x => x.typeId === 'eb').map(x => x.date))], ['2027-08-14', '2027-08-28']);
	assert.deepEqual([...new Set(r.slots.filter(x => x.typeId === 'kg').map(x => x.date))], ['2027-08-02', '2027-08-16']);
	assert.equal(C.planRollout(cfg, Object.assign({}, pat, { cycle: 1 }), '2027-08-02', '2027-08-29').slots.length, 4 * (12 + 2), 'with one week only the blocks of week 1 count');
});
ok('local time with its zone', () => {
	assert.deepEqual(C.zoneRule('Europe/Berlin'), { std: 60, dst: 120 }); assert.deepEqual(C.zoneRule('Europe/Vienna'), { std: 60, dst: 120 }); assert.deepEqual(C.zoneRule('Europe/Zurich'), { std: 60, dst: 120 });
	assert.deepEqual(C.zoneRule('Europe/London'), { std: 0, dst: 60 }); assert.equal(C.zoneRule('America/New_York'), null); assert.equal(C.zoneRule('Asia/Tokyo'), null); assert.equal(C.zoneRule('Nowhere/Else'), null); assert.equal(C.zoneRule(''), null);
	const ev = { uid: 'vp-z', kind: 'slot', state: 'free', typeCode: 'KV', practId: 'p1', start: new Date('2027-01-04T07:00:00Z'), end: new Date('2027-01-04T07:15:00Z') };
	C.setOptions({ zone: 'Europe/Berlin' });
	const ics = C.buildIcs(ev, 'ABSAGEN');
	assert.ok(ics.includes('DTSTART;TZID=Europe/Berlin:20270104T080000\r\n')); assert.ok(ics.includes('DTEND;TZID=Europe/Berlin:20270104T081500\r\n'));
	assert.ok(ics.includes('BEGIN:VTIMEZONE\r\nTZID:Europe/Berlin\r\nBEGIN:DAYLIGHT\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nDTSTART:19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nBEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\nBEGIN:VEVENT'));
	const back = C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin', 'ABSAGEN'); assert.equal(back.start.toISOString(), '2027-01-04T07:00:00.000Z'); assert.equal(back.startMin, 480); assert.equal(back.dirty, false);
	const summer = C.buildIcs(Object.assign({}, ev, { start: new Date('2027-06-14T06:20:00Z'), end: new Date('2027-06-14T06:40:00Z') }), 'X'); assert.ok(summer.includes('DTSTART;TZID=Europe/Berlin:20270614T082000'));
	// an entry still written in UTC is marked for rewriting once the zone can be written
	C.setOptions({}); const utc = C.buildIcs(ev, 'ABSAGEN'); assert.ok(utc.includes('DTSTART:20270104T070000Z')); assert.equal(C.eventToObj(C.parseIcs(utc)[0], 'Europe/Berlin', 'ABSAGEN').dirty, false);
	C.setOptions({ zone: 'Europe/Berlin' }); assert.equal(C.eventToObj(C.parseIcs(utc)[0], 'Europe/Berlin', 'ABSAGEN').dirty, true);
	// zones without the European rule keep UTC
	C.setOptions({ zone: 'America/New_York' }); assert.ok(C.buildIcs(ev, 'X').includes('DTSTART:20270104T070000Z')); C.setOptions({});
});
ok('reduced staffing', () => {
	const c3 = Object.assign({}, cfg, { vacations: [], reductions: [{ id: 'r1', practitionerIds: ['p1'], from: '2027-04-05', to: '2027-04-09', weekdays: [], typeCode: '', every: 4 }] });
	// one week: Mon 12+6, Tue 12+3, Wed 8, Thu 12+12, Fri 12 = 77; every fourth of each block falls away: 3+1 + 3+0 + 2 + 3+3 + 3 = 18
	const r = C.planRollout(c3, pattern, '2027-04-05', '2027-04-09'); assert.equal(r.reduced, 18); assert.equal(r.slots.length, 77 - 18);
	assert.deepEqual(r.slots.filter(x => x.date === '2027-04-05' && x.typeId === 'kg').map(x => x.startMin).slice(0, 5), [480, 500, 520, 560, 580], 'the fourth slot (09:00) is missing');
	assert.equal(C.planRollout(c3, Object.assign({}, pattern, { practitionerId: 'p2' }), '2027-04-05', '2027-04-09').slots.length, 77, 'other practitioners are not affected');
	const only = Object.assign({}, c3, { reductions: [{ id: 'r2', practitionerIds: [], from: '2027-04-05', to: '2027-04-09', weekdays: [1], typeCode: 'KG', every: 2 }] });
	assert.equal(C.planRollout(only, pattern, '2027-04-05', '2027-04-09').reduced, 6, 'Monday KG only, every second');
	assert.equal(C.reductionN(c3, 'p1', '2027-04-12', 'KG'), 0); assert.equal(C.reductionN(c3, 'p1', '2027-04-06', 'KG'), 4);
	const slots = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ date: '2027-04-05', typeCode: 'KG', startMin: 480 + i * 20, endMin: 500 + i * 20 })).concat([{ date: '2027-04-05', typeCode: 'MT', startMin: 840, endMin: 870 }, { date: '2027-04-05', typeCode: 'MT', startMin: 870, endMin: 900 }]);
	const t = C.thin(slots, 4); assert.deepEqual(t.map(x => x.slot.startMin), [540, 620]); assert.equal(t[0].run.length, 8); assert.deepEqual(C.thin(slots, 2).map(x => x.slot.startMin), [500, 540, 580, 620, 870]); assert.equal(C.thin(slots, 1).length, 0);
});
ok('foreign properties survive a rewrite', () => {
	C.setOptions({ zone: 'Europe/Berlin' });
	const base = C.buildIcs({ uid: 'u1', kind: 'slot', practId: 'p1', typeCode: 'KG', colorHex: '#FFB6C1', paid: true, state: 'free', start: new Date('2027-06-14T06:00:00Z'), end: new Date('2027-06-14T06:20:00Z') }, 'ABSAGEN');
	const longCode = 'X-JOHM-ORIGINAL;X-FROM=mail:' + 'a'.repeat(120);
	const foreign = ['X-JOHM-CODE:R-4711', longCode, 'SEQUENCE:3', 'ATTENDEE;CN="Erika Muster":mailto:erika@example.org', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Erinnerung', 'TRIGGER:-PT15M', 'END:VALARM'];
	// a service books the slot through the template and adds its own properties
	const booked = base.replace(/\r\n /g, '').replace('Name: \\nVorname: ', 'Name: Muster\\nVorname: Erika').replace('END:VEVENT', foreign.join('\r\n') + '\r\nEND:VEVENT');
	const v = C.parseIcs(booked)[0], o = C.eventToObj(v, 'Europe/Berlin', 'ABSAGEN');
	assert.equal(o.state, 'booked'); assert.ok(o.dirty, 'changed outside VisitPlan'); assert.deepEqual(o.extra, foreign);
	assert.ok(/^Name: Muster/.test(o.description), 'the description of a reminder does not replace the one of the entry');
	const again = C.buildIcs(o, 'ABSAGEN').replace(/\r\n /g, '');
	foreign.forEach(line => assert.ok(again.includes('\r\n' + line + '\r\n'), 'kept: ' + line.slice(0, 30)));
	assert.equal((again.match(/\r\nX-JOHM-CODE:/g) || []).length, 1); assert.equal((again.match(/\r\nDESCRIPTION:/g) || []).length, 2);
	assert.ok(again.indexOf('X-JOHM-CODE') < again.indexOf('END:VEVENT')); assert.ok(/X-VISITPLAN-STATE:booked/.test(again)); assert.ok(/SUMMARY:KG: Erika Muster\r\n/.test(again));
	// a second rewrite changes nothing more and does not double anything
	const o2 = C.eventToObj(C.parseIcs(C.buildIcs(o, 'ABSAGEN'))[0], 'Europe/Berlin', 'ABSAGEN'); assert.deepEqual(o2.extra, foreign); assert.ok(!o2.dirty);
	// VisitPlan's own properties are never taken as foreign, and an entry without foreign lines stays as it was
	assert.deepEqual(C.eventToObj(C.parseIcs(base)[0], 'Europe/Berlin', 'ABSAGEN').extra, []);
});
ok('reservation in the remark', () => {
	assert.equal(C.reservedUntil('Reserviert bis 14.06.2027 08:30', 'Europe/Berlin').toISOString(), '2027-06-14T06:30:00.000Z');
	assert.equal(C.reservedUntil('Reserviert bis 14.01.2027 08:30 (johm)', 'Europe/Berlin').toISOString(), '2027-01-14T07:30:00.000Z');
	assert.equal(C.reservedUntil('MA Sono', 'Europe/Berlin'), null); assert.equal(C.reservedUntil('', 'Europe/Berlin'), null); assert.equal(C.reservedUntil('Reserviert bis 14.13.2027 08:30', 'Europe/Berlin'), null);
});
ok('a name typed into the title books the slot', () => {
	C.setOptions({ zone: 'Europe/Berlin' });
	const free = C.buildIcs({ uid: 'u2', kind: 'slot', practId: 'p1', typeCode: 'SELF', colorHex: '#ADD8E6', paid: true, state: 'free', start: new Date('2027-01-21T11:50:00Z'), end: new Date('2027-01-21T12:15:00Z') }, 'ABSAGEN').replace(/\r\n /g, '');
	const read = (ics) => C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin', 'ABSAGEN');
	assert.equal(read(free).state, 'free'); assert.ok(!read(free).dirty);
	const o = read(free.replace('SUMMARY:SELF\r\n', 'SUMMARY:SELF: Erika Muster\r\n'));
	assert.equal(o.state, 'booked'); assert.equal(o.person, 'Muster'); assert.equal(o.firstName, 'Erika'); assert.ok(o.dirty, 'template is filled in on the next write');
	const back = C.buildIcs(o, 'ABSAGEN').replace(/\r\n /g, ''); assert.ok(/DESCRIPTION:Name: Muster\\nVorname: Erika\\n/.test(back)); assert.ok(/SUMMARY:SELF: Erika Muster\r\n/.test(back)); assert.ok(!read(back).dirty);
	assert.deepEqual(C.nameFromTitle('SELF Erika Maria Muster; MA Sono', 'SELF'), { person: 'Muster', firstName: 'Erika Maria', note: 'MA Sono' });
	assert.deepEqual(C.nameFromTitle('Muster', 'SELF'), { person: 'Muster', firstName: '', note: '' });
	assert.equal(C.nameFromTitle('SELF', 'SELF'), null); assert.equal(C.nameFromTitle('self:', 'SELF'), null); assert.equal(C.nameFromTitle('ABSAGEN \u00B7 SELF', 'SELF', 'ABSAGEN'), null);
	assert.equal(C.nameFromTitle('SELFIE Muster', 'SELF').firstName, 'SELFIE', 'a longer word is not the code');
	// the template wins over the title, and emptying the template of a booked slot still releases it
	const both = read(free.replace('SUMMARY:SELF\r\n', 'SUMMARY:SELF: Jemand Anders\r\n').replace('Name: \\nVorname: ', 'Name: Probe\\nVorname: Jana')); assert.equal(both.person, 'Probe');
	const released = read(back.replace('Name: Muster\\nVorname: Erika', 'Name: \\nVorname: ')); assert.equal(released.state, 'free'); assert.equal(released.person, '');
});
ok('dropped and cancelled slots', () => {
	C.setOptions({ zone: 'Europe/Berlin' });
	const base = { uid: 'u3', kind: 'slot', practId: 'p1', typeCode: 'GYN', colorHex: '#98FB98', paid: true, start: new Date('2027-01-25T07:15:00Z'), end: new Date('2027-01-25T07:30:00Z') };
	const read = (ics) => C.eventToObj(C.parseIcs(ics)[0], 'Europe/Berlin', 'ABSAGEN');
	const off = C.buildIcs(Object.assign({}, base, { state: 'off', reason: 'Urlaub 25.01.2027', offRef: 'v1' }), 'ABSAGEN').replace(/\r\n /g, '');
	assert.ok(/SUMMARY:ENTF\u00C4LLT \u00B7 GYN\r\n/.test(off)); assert.ok(/\r\nCOLOR:lightgray\r\n/.test(off)); assert.ok(/X-VISITPLAN-COLOR:#98FB98/.test(off)); assert.ok(/TRANSP:TRANSPARENT/.test(off)); assert.ok(/Anmerkung: \\nGrund: Urlaub 25\.01\.2027/.test(off));
	const o = read(off); assert.equal(o.state, 'off'); assert.equal(o.reason, 'Urlaub 25.01.2027'); assert.equal(o.offRef, 'v1'); assert.equal(o.colorHex, '#98FB98'); assert.ok(!o.dirty); assert.ok(!C.hasPerson('off'));
	// back to free: reason, prefix and colour are gone
	const free = C.buildIcs(Object.assign({}, o, { state: 'free', reason: '', offRef: '' }), 'ABSAGEN').replace(/\r\n /g, ''); assert.ok(/SUMMARY:GYN\r\n/.test(free)); assert.ok(/COLOR:palegreen/.test(free)); assert.ok(!/Grund|REASON|OFFREF|TRANSP/.test(free)); assert.ok(!read(free).dirty);
	// a name written into a dropped slot: it has to be cancelled
	const sneaked = read(off.replace('Name: \\nVorname: ', 'Name: Muster\\nVorname: Erika')); assert.equal(sneaked.state, 'cancel'); assert.equal(sneaked.person, 'Muster'); assert.equal(sneaked.reason, 'Urlaub 25.01.2027');
	// the three looks
	const booked = Object.assign({}, base, { person: 'Muster', firstName: 'Erika' });
	const cancel = C.buildIcs(Object.assign({}, booked, { state: 'cancel', reason: 'Urlaub' }), 'ABSAGEN'); assert.ok(/SUMMARY:ABSAGEN \u00B7 GYN: Erika Muster\r\n/.test(cancel)); assert.ok(/COLOR:lightsalmon/.test(cancel)); assert.ok(!/TRANSP/.test(cancel), 'still busy until it is cancelled');
	const done = C.buildIcs(Object.assign({}, booked, { state: 'cancelled', reason: 'Urlaub; abgesagt am 20.01.2027' }), 'ABSAGEN').replace(/\r\n /g, ''); assert.ok(/SUMMARY:ABGESAGT \u00B7 GYN: Erika Muster\r\n/.test(done)); assert.ok(/COLOR:thistle/.test(done)); assert.ok(/TRANSP:TRANSPARENT/.test(done));
	const d = read(done); assert.equal(d.state, 'cancelled'); assert.equal(d.person, 'Muster'); assert.equal(d.reason, 'Urlaub; abgesagt am 20.01.2027'); assert.ok(!d.dirty);
	// a service sets only the state: the entry is outdated and gets its look with the next write
	const svc = read(C.buildIcs(Object.assign({}, booked, { state: 'cancel' }), 'ABSAGEN').replace('X-VISITPLAN-STATE:cancel', 'X-VISITPLAN-STATE:cancelled')); assert.equal(svc.state, 'cancelled'); assert.ok(svc.dirty);
	// configurable
	C.setOptions({ zone: 'Europe/Berlin', offPrefix: 'F\u00C4LLT AUS', offColor: '#C0C0C0' });
	const own = C.buildIcs(Object.assign({}, base, { state: 'off' }), 'ABSAGEN'); assert.ok(/SUMMARY:F\u00C4LLT AUS \u00B7 GYN/.test(own)); assert.ok(/COLOR:silver/.test(own));
	C.setOptions({ zone: 'Europe/Berlin' });
});
ok('pattern from the slots of a week', () => {
	const types = [{ id: 'g', code: 'GYN' }, { id: 's', code: 'SELF' }];
	const slot = (date, a, b, c) => ({ date, startMin: a, endMin: b, typeCode: c });
	const res = C.blocksFromSlots([slot('2027-01-06', 495, 510, 'GYN'), slot('2027-01-06', 480, 495, 'GYN'), slot('2027-01-06', 510, 535, 'SELF'), slot('2027-01-06', 560, 585, 'SELF'), slot('2027-01-04', 480, 495, 'GYN'), slot('2027-01-04', 600, 615, 'ALT')], types);
	assert.deepEqual(res.blocks, [{ weekday: 1, start: '08:00', end: '08:15', typeId: 'g' }, { weekday: 3, start: '08:00', end: '08:30', typeId: 'g' }, { weekday: 3, start: '08:30', end: '08:55', typeId: 's' }, { weekday: 3, start: '09:20', end: '09:45', typeId: 's' }]);
	assert.equal(res.unknown, 1); assert.deepEqual(C.blocksFromSlots([], types), { blocks: [], unknown: 0 });
});
ok('import of old entries by rules', () => {
	const rules = [{ text: 'GYN', typeCode: 'GYN' }, { text: 'Schw', typeCode: 'SCHW' }];
	const ev = (lines) => C.parseIcs('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x1\r\n' + lines.join('\r\n') + '\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n')[0];
	const at = ['DTSTART;TZID=Europe/Berlin:20270114T081500', 'DTEND;TZID=Europe/Berlin:20270114T083000'];
	let it = C.importEntry(ev(at.concat(['SUMMARY:GYN M\u00FCller\\, Anna'])), 'Europe/Berlin', rules, 'AKUT');
	assert.equal(it.typeCode, 'GYN'); assert.ok(it.matched); assert.equal(it.person, 'M\u00FCller'); assert.equal(it.firstName, 'Anna'); assert.equal(it.date, '2027-01-14'); assert.equal(it.startMin, 495); assert.equal(it.endMin, 510); assert.equal(it.start.toISOString(), '2027-01-14T07:15:00.000Z');
	it = C.importEntry(ev(at.concat(['SUMMARY:schw: Anna Maria Muster\\; Erstgespr\u00E4ch'])), 'Europe/Berlin', rules, 'AKUT'); assert.equal(it.typeCode, 'SCHW'); assert.equal(it.person, 'Muster'); assert.equal(it.firstName, 'Anna Maria'); assert.equal(it.note, 'Erstgespr\u00E4ch');
	it = C.importEntry(ev(at.concat(['SUMMARY:GYN'])), 'Europe/Berlin', rules, 'AKUT'); assert.equal(it.typeCode, 'GYN'); assert.equal(it.person, ''); assert.equal(it.firstName, '');
	it = C.importEntry(ev(at.concat(['SUMMARY:Gynefix Beratung'])), 'Europe/Berlin', rules, 'AKUT'); assert.ok(!it.matched, 'a longer word is not the code'); assert.equal(it.typeCode, 'AKUT'); assert.equal(it.person, 'Beratung');
	it = C.importEntry(ev(['DTSTART:20270114T071500Z', 'DURATION:PT20M', 'SUMMARY:Muster']), 'Europe/Berlin', rules, 'AKUT'); assert.equal(it.endMin - it.startMin, 20); assert.equal(it.person, 'Muster');
	assert.equal(C.importEntry(ev(['DTSTART;VALUE=DATE:20270114', 'SUMMARY:Urlaub']), 'Europe/Berlin', rules, 'AKUT'), null);
	assert.equal(C.importEntry(ev(at.concat(['SUMMARY:GYN', 'STATUS:CANCELLED'])), 'Europe/Berlin', rules, 'AKUT'), null);
	assert.equal(C.importEntry(ev(at.concat(['SUMMARY:GYN', 'X-VISITPLAN-KIND:slot'])), 'Europe/Berlin', rules, 'AKUT'), null);
	// the separator of a rule is optional in the title, with or without a blank after it
	const kv = [{ text: 'KV:', typeCode: 'KV' }, { text: 'Schw:', typeCode: 'SCHW' }];
	['KV:Muster', 'KV: Muster', 'KV Muster', 'kv :Muster', 'KV-Muster', 'KV:  Muster'].forEach(t => { const x = C.importEntry(ev(at.concat(['SUMMARY:' + t])), 'Europe/Berlin', kv, 'AKUT'); assert.ok(x.matched, t); assert.equal(x.typeCode, 'KV'); assert.equal(x.person, 'Muster', t); });
	it = C.importEntry(ev(at.concat(['SUMMARY:Schw:Erika Muster'])), 'Europe/Berlin', kv, 'AKUT'); assert.equal(it.typeCode, 'SCHW'); assert.equal(it.firstName, 'Erika');
	assert.ok(!C.importEntry(ev(at.concat(['SUMMARY:KVMuster'])), 'Europe/Berlin', kv, 'AKUT').matched);
	assert.deepEqual(C.personFromText('  von der Heide ,  Eva '), { person: 'von der Heide', firstName: 'Eva' });
});
ok('save-time sync: same rules as lib/Service/SlotSync.php (tests/sync_cases.json)', () => {
	const data = require('./sync_cases.json'), st = data.settings;
	C.setOptions({ zone: st.tz, appUrl: st.appUrl });
	data.cases.filter(c => !c.phpOnly).forEach(c => {
		const o = C.eventToObj(C.parseIcs(c.ics.join('\r\n') + '\r\n')[0], st.tz, st.cancelPrefix), e = c.expect;
		assert.equal(o.state, e.state, c.name + ': state');
		['person', 'firstName', 'note', 'phone', 'sms'].forEach(k => assert.deepEqual(o[k], e[k], c.name + ': ' + k));
		if ('reason' in e) { assert.equal(o.reason, e.reason, c.name + ': reason'); }
		if ('freed' in e) { assert.equal(!!o.freed, e.freed, c.name + ': freed'); assert.equal(/\r\nX-VISITPLAN-FREED:/.test(C.buildIcs(o, st.cancelPrefix)), e.freed, c.name + ': freed written'); }
		if ('chain' in e) { assert.equal(/\r\nX-VISITPLAN-CHAIN:/.test(C.buildIcs(o, st.cancelPrefix)) ? o.chain : '', e.chain, c.name + ': chain'); }
		if ('freedBy' in e) { assert.equal(o.freedBy, e.freedBy, c.name + ': who cancelled'); if (!c.unchanged) { assert.equal(C.buildIcs(o, st.cancelPrefix).replace(/\r\n /g, '').includes('X-VISITPLAN-FREED-BY:'), e.freedBy !== '', c.name + ': who cancelled written'); } }
		if ('notes' in e) { assert.equal(o.notes, e.notes, c.name + ': the fixed lines are no note'); }
		assert.equal(o.noLink, !c.ics.some(l => l.indexOf('In VisitPlan bearbeiten') >= 0), c.name + ': link noticed');
		if (c.unchanged) { return; }
		assert.equal(C.summaryFor(o, st.cancelPrefix), e.summary, c.name + ': title');
		const ics = C.buildIcs(o, st.cancelPrefix);
		assert.equal((/\r\nCOLOR:([^\r]*)/.exec(ics) || [])[1], e.color, c.name + ': colour');
		assert.equal(/\r\nTRANSP:/.test(ics), e.transp, c.name + ': blocks time');
		const desc = C.parseIcs(ics)[0].DESCRIPTION.value.replace(/\\n/g, '\n').replace(/\\,/g, ',');
		assert.ok(desc.indexOf('\u25B6 In VisitPlan bearbeiten: ' + data.link + '\nPflichtfelder: Name, Vorname, Telefon\nName: ') === 0, c.name + ': link on top');
	});
	C.setOptions({});
});
ok('waiting list: entry as a task, who fits a slot, time to answer', () => {
	C.setOptions({ zone: 'Europe/Berlin' });
	const w = { uid: 'w1', status: 'wait', practId: 'p1', typeCode: 'KG', from: '2027-01-11', to: '2027-01-29', urgent: false, created: new Date('2026-11-30T14:00:00Z'), person: 'Muster', firstName: 'Erika',
		phone: '0151 5550101', email: 'erika@example.org', note: 'nur vormittags', viaMail: true, viaSms: false, declined: [], by: 'anna', extra: ['X-JOHM-CODE:N-1'] };
	const ics = C.buildTodo(w, new Date('2026-11-30T14:05:00Z'));
	assert.ok(ics.includes('BEGIN:VTODO') && ics.includes('STATUS:NEEDS-ACTION') && ics.includes('DUE;VALUE=DATE:20270129') && ics.includes('PRIORITY:5') && ics.includes('\r\nX-JOHM-CODE:N-1\r\n'));
	assert.equal(C.parseIcs(ics).length, 0, 'not read as an event');
	assert.ok(ics.includes('\r\nSUMMARY:Nachrücker KG: Erika Muster\r\n'), 'the title says it is a waiting-list entry');
	assert.equal(C.todoToObj(C.parseIcs(ics, 'VTODO')[0]).dirty, false);
	assert.equal(C.todoToObj(C.parseIcs(ics.replace('SUMMARY:Nachrücker KG', 'SUMMARY:KG'), 'VTODO')[0]).dirty, true, 'a title of 0.5.21 to 0.5.25 is rewritten');
	const back = C.todoToObj(C.parseIcs(ics, 'VTODO')[0]);
	['uid', 'status', 'practId', 'typeCode', 'from', 'to', 'urgent', 'person', 'firstName', 'phone', 'email', 'note', 'viaMail', 'viaSms', 'by'].forEach(k => assert.deepEqual(back[k], w[k], k));
	assert.equal(back.created.toISOString(), '2026-11-30T14:00:00.000Z'); assert.equal(back.notes, '', 'consent lines are no note');
	// the description wins: consent given in the Calendar app
	const edited = C.todoToObj(C.parseIcs(ics.replace('Angebot per SMS: nein', 'Angebot per SMS: ja'), 'VTODO')[0]); assert.equal(edited.viaSms, true);
	const offered = C.todoToObj(C.parseIcs(C.buildTodo(Object.assign({}, back, { status: 'offered', offer: 'vp-9', offerUntil: new Date('2027-01-10T08:00:00Z'), declined: ['vp-1', 'vp-2'] })), 'VTODO')[0]);
	assert.equal(offered.status, 'offered'); assert.equal(offered.offer, 'vp-9'); assert.equal(offered.offerUntil.toISOString(), '2027-01-10T08:00:00.000Z'); assert.deepEqual(offered.declined, ['vp-1', 'vp-2']);
	assert.ok(/STATUS:COMPLETED[\s\S]*X-VISITPLAN-BOOKED:vp-9/.test(C.buildTodo(Object.assign({}, offered, { status: 'booked', booked: 'vp-9' }))));
	// who fits
	const now = Date.parse('2027-01-11T08:00:00Z'), slot = (date, h, extra) => Object.assign({ uid: 'vp-' + date + h, typeCode: 'KG', practId: 'p1', date, start: new Date(date + 'T' + h + ':00:00Z') }, extra || {});
	const a = Object.assign({}, back, { uid: 'a', created: new Date('2026-12-01T00:00:00Z') }), b = Object.assign({}, back, { uid: 'b', created: new Date('2026-12-05T00:00:00Z'), urgent: true }),
		c = Object.assign({}, back, { uid: 'c', practId: 'p2', created: new Date('2026-11-01T00:00:00Z') }), d = Object.assign({}, back, { uid: 'd', status: 'offered' }), e = Object.assign({}, back, { uid: 'e', typeCode: 'MT' });
	const ids = (s) => C.matchWaiters(s, [a, b, c, d, e], now).map(x => x.uid);
	assert.deepEqual(ids(slot('2027-01-20', '09')), ['b', 'a'], 'more than 72 hours ahead: same practitioner only, urgent first');
	assert.deepEqual(ids(slot('2027-01-13', '09')), ['b', 'c', 'a'], 'within 72 hours: any practitioner, then who waits longest');
	assert.deepEqual(ids(slot('2027-02-01', '09')), [], 'outside the wished period');
	assert.deepEqual(C.matchWaiters(slot('2027-01-20', '09'), [Object.assign({}, a, { declined: ['vp-2027-01-2009'] })], now), [], 'declined once, not offered again');
	// free slots for one person, for "Find a slot" in the waiting list
	const fs = (date, h, extra) => slot(date, h, Object.assign({ state: 'free' }, extra || {}));
	const pool = [fs('2027-01-20', '10'), fs('2027-01-20', '09'), fs('2027-01-13', '09', { practId: 'p2' }), fs('2027-01-20', '09', { practId: 'p2', uid: 'other' }),
		fs('2027-01-14', '09', { state: 'booked' }), fs('2027-01-15', '09', { state: 'off' }), fs('2027-01-16', '09', { typeCode: 'MT' }), fs('2027-02-01', '09'), fs('2027-01-11', '07')];
	const sw = (w) => C.slotsForWaiter(w, pool, now).map(s => s.practId + ' ' + s.date + ' ' + s.start.getUTCHours());
	assert.deepEqual(sw(a), ['p2 2027-01-13 9', 'p1 2027-01-20 9', 'p1 2027-01-20 10'], 'bound: own practitioner, others only within 72 hours; earliest first; free, future, own type, in the period');
	assert.deepEqual(sw(Object.assign({}, a, { practId: '' })), ['p2 2027-01-13 9', 'p1 2027-01-20 9', 'p2 2027-01-20 9', 'p1 2027-01-20 10'], 'not bound: any practitioner');
	assert.deepEqual(sw(Object.assign({}, a, { declined: ['vp-2027-01-2009'] })), ['p2 2027-01-13 9', 'p1 2027-01-20 10'], 'a declined slot is not shown again');
	assert.deepEqual(C.slotsForWaiter(a, pool, now).map(s => s.freed || ''), ['', '', ''], 'slots that were never booked count');
	// a waiting-list entry read and written again has every property once (Nextcloud refuses doubles with HTTP 415)
	const once = C.buildTodo(C.todoToObj(C.parseIcs(C.buildTodo(Object.assign({}, a, { extra: ['X-JOHN-REF:7'] })), 'VTODO')[0]));
	['CREATED', 'DUE', 'PRIORITY', 'DTSTART', 'X-JOHN-REF'].forEach(n => assert.equal(once.split('\r\n').filter(l => l.startsWith(n + ':') || l.startsWith(n + ';')).length, 1, n + ' once'));
	const doubled = C.buildTodo(Object.assign({}, a, { extra: ['DUE;VALUE=DATE:20270101', 'CREATED:20261201T080000Z', 'PRIORITY:9'] }));
	assert.equal(doubled.split('\r\n').filter(l => /^(DUE|CREATED|PRIORITY)[;:]/.test(l)).length, 3, 'doubles of earlier versions are dropped');
	// the same person twice on the waiting list
	const pw = (first, last, phone, extra) => Object.assign({ uid: Math.random().toString(36), status: 'wait', firstName: first, person: last, phone: phone }, extra || {});
	assert.equal(C.phoneKey('+49 151 555-0101'), '01515550101'); assert.equal(C.phoneKey('0049 151 5550101'), '01515550101');
	assert.ok(C.sameWaiter(pw('Erika', 'Muster', '1'), pw(' erika ', 'MUSTER', '2')), 'same name, any phone');
	assert.ok(C.sameWaiter(pw('Erika', 'Muster', '0151 5550101'), pw('Erika', 'Mustermann', '+49 151 5550101')), 'same first name and phone');
	assert.ok(!C.sameWaiter(pw('Erika', 'Muster', '0151 5550101'), pw('Lena', 'Muster', '0151 5550101')), 'a daughter on the same phone is someone else');
	assert.ok(!C.sameWaiter(pw('Erika', 'Muster', ''), pw('Erika', 'Probe', '')), 'no phone, other name');
	assert.equal(C.duplicateWaiter(pw('Erika', 'Muster', '1'), [pw('Erika', 'Muster', '1', { status: 'gone' }), pw('Erika', 'Muster', '1', { status: 'booked' })]), null, 'closed entries do not count');
	assert.ok(C.duplicateWaiter(pw('Erika', 'Muster', '1'), [pw('Erika', 'Muster', '9', { status: 'offered' })]), 'an offer running counts');
	// follow-ups and chains: free slots near a target date, and the chain fields of a booked slot
	const near = [fs('2027-01-20', '09'), fs('2027-01-19', '10'), fs('2027-01-23', '09'), fs('2027-01-24', '09'), fs('2027-01-20', '08', { practId: 'p2' }), fs('2027-01-21', '09', { typeCode: 'MT' })];
	assert.deepEqual(C.slotsNear('2027-01-20', 3, a.typeCode, ['p1'], near, now).map(s => s.date + ' ' + s.start.getUTCHours()), ['2027-01-20 9', '2027-01-19 10', '2027-01-23 9'], 'nearest day first, within the tolerance, own type and practitioner');
	assert.equal(C.slotsNear('2027-01-20', 0, a.typeCode, [], near, now).length, 2, 'any practitioner when none is given');
	assert.equal(C.chainTarget('2027-01-20', { afterDays: 28 }), '2027-02-17');
	const full = (st) => Object.assign(slot('2027-01-20', '09', { kind: 'slot', state: st, person: 'Muster', firstName: 'Erika', end: new Date('2027-01-20T09:15:00Z') }), { chain: 'k1', step: 2 });
	const cb = C.eventToObj(C.parseIcs(C.buildIcs(full('booked')))[0], 'Europe/Berlin'); assert.equal(cb.chain, 'k1'); assert.equal(cb.step, 2);
	assert.ok(!/X-VISITPLAN-CHAIN/.test(C.buildIcs(full('free'))), 'a free slot belongs to no chain');
	// time to answer
	const dl = (date, h) => C.offerDeadline(new Date(date + 'T' + h + ':00:00Z'), now).toISOString();
	assert.equal(dl('2027-01-20', '09'), '2027-01-12T08:00:00.000Z', 'more than 3 days: 24 hours');
	assert.equal(dl('2027-01-13', '09'), '2027-01-11T12:00:00.000Z', '1 to 3 days: 4 hours');
	assert.equal(dl('2027-01-11', '20'), '2027-01-11T09:00:00.000Z', 'under a day: 1 hour');
	assert.equal(dl('2027-01-11', '08'), '2027-01-11T08:00:00.000Z', 'never after the start');
	const note = C.reservedNote(new Date('2027-01-11T09:00:00Z'), 'Europe/Berlin'); assert.equal(note, 'Reserviert bis 11.01.2027 10:00');
	assert.equal(C.reservedUntil(note, 'Europe/Berlin').toISOString(), '2027-01-11T09:00:00.000Z', 'read back as a reservation');
	C.setOptions({});
});
ok('overlapping blocks of a weekly pattern', () => {
	const b = (weekday, start, end, week) => ({ weekday, start, end, week });
	const x = b(1, '08:00', '10:00'), y = b(1, '09:30', '11:00'), z = b(1, '10:00', '12:00'), w = b(2, '09:00', '10:00'), v = b(1, '09:00', '09:30', 2);
	assert.deepEqual(C.overlappingBlocks([x, y, z, w, v]), [[x, y], [y, z]], 'touching blocks and other days or weeks do not count');
});
// CalDAV client: a delete that meets an entry that is gone already has done its job
require('../src/dav.js');
(async () => {
	const D = globalThis.VisitPlan.dav, calls = [];
	const reply = (status) => ({ status, text: async () => '', headers: { get: () => null } });
	globalThis.fetch = async (url, o) => { calls.push(o.method + ' ' + url); return reply(o.method === 'DELETE' ? 412 : url.endsWith('gone.ics') ? 404 : 200); };
	assert.equal(await D.deleteEvent('/cal/gone.ics', '"1"'), true); assert.deepEqual(calls, ['DELETE /cal/gone.ics', 'GET /cal/gone.ics']);
	let err = null; try { await D.deleteEvent('/cal/changed.ics', '"1"'); } catch (e) { err = e; } assert.ok(err && err.status === 412, 'a changed entry is not deleted');
	globalThis.fetch = async () => reply(404); assert.equal(await D.deleteEvent('/cal/x.ics', '"1"'), true);
	console.log('ok delete of an entry that is gone'); n++;
	console.log(n + ' tests passed');
})().catch(e => { console.error(e); process.exit(1); });
