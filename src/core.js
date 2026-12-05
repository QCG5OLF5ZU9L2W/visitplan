/**
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * VisitPlan core: dates, holidays (DE/AT/CH), time zones, slot planning, iCalendar.
 * Pure logic without DOM access, so it can be tested with Node.
 */
(function (root) {
	'use strict';
	var VP = root.VisitPlan = root.VisitPlan || {};

	/**
	 * zone: write times in this time zone instead of UTC where its rules are known. noteInTitle: show the remark in the title.
	 * appUrl: absolute address of VisitPlan; when set, every slot carries a link to edit it in VisitPlan.
	 */
	var opts = { zone: '', noteInTitle: false, appUrl: '' };
	/** How slots that do not take place are shown: free slot dropped (off), booked slot to be cancelled (cancel), cancellation done (cancelled). */
	var DISPLAY = { offPrefix: 'ENTF\u00C4LLT', donePrefix: 'ABGESAGT', offColor: '#D3D3D3', cancelColor: '#FFA07A', doneColor: '#D8BFD8' };
	function setOptions(o) {
		o = o || {}; opts.zone = o.zone || ''; opts.noteInTitle = !!o.noteInTitle; opts.appUrl = o.appUrl || '';
		Object.keys(DISPLAY).forEach(function (k) { opts[k] = typeof o[k] === 'string' && o[k].trim() ? o[k].trim() : DISPLAY[k]; });
	}
	/** True when the slot carries a person: booked, to be cancelled or cancelled. */
	function hasPerson(state) { return state === 'booked' || state === 'cancel' || state === 'cancelled'; }

	// ---------- dates (local calendar dates as 'YYYY-MM-DD') ----------
	function pad(n) { return (n < 10 ? '0' : '') + n; }
	function ymd(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
	function parseYmd(s) { var p = String(s).split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
	function toJd(s) { var p = parseYmd(s); return Math.round(Date.UTC(p.y, p.m - 1, p.d) / 86400000); }
	function fromJd(n) { var dt = new Date(n * 86400000); return ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()); }
	function addDays(s, n) { return fromJd(toJd(s) + n); }
	/** 1 = Monday ... 7 = Sunday */
	function weekday(s) { var d = new Date(toJd(s) * 86400000).getUTCDay(); return d === 0 ? 7 : d; }
	function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && fromJd(toJd(s)) === s; }
	function toMin(hhmm) { var p = String(hhmm).split(':'); return (+p[0]) * 60 + (+p[1]); }
	function fromMin(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }

	// ---------- holidays ----------
	function easter(y) {
		var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
		var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
		var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
		var mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
		return ymd(y, mo, da);
	}
	function fixed(m, d) { return function (y) { return ymd(y, m, d); }; }
	function easterOff(n) { return function (y) { return addDays(easter(y), n); }; }
	function repentance(y) { var s = ymd(y, 11, 22); while (weekday(s) !== 3) { s = addDays(s, -1); } return s; }

	var REGIONS = {
		DE: [['BW', 'Baden-Württemberg'], ['BY', 'Bayern'], ['BE', 'Berlin'], ['BB', 'Brandenburg'], ['HB', 'Bremen'], ['HH', 'Hamburg'],
			['HE', 'Hessen'], ['MV', 'Mecklenburg-Vorpommern'], ['NI', 'Niedersachsen'], ['NW', 'Nordrhein-Westfalen'], ['RP', 'Rheinland-Pfalz'],
			['SL', 'Saarland'], ['SN', 'Sachsen'], ['ST', 'Sachsen-Anhalt'], ['SH', 'Schleswig-Holstein'], ['TH', 'Thüringen']],
		AT: [['AT', 'Österreich']],
		CH: [['AG', 'Aargau'], ['AI', 'Appenzell Innerrhoden'], ['AR', 'Appenzell Ausserrhoden'], ['BE', 'Bern'], ['BL', 'Basel-Landschaft'],
			['BS', 'Basel-Stadt'], ['FR', 'Freiburg'], ['GE', 'Genf'], ['GL', 'Glarus'], ['GR', 'Graubünden'], ['JU', 'Jura'], ['LU', 'Luzern'],
			['NE', 'Neuenburg'], ['NW', 'Nidwalden'], ['OW', 'Obwalden'], ['SG', 'St. Gallen'], ['SH', 'Schaffhausen'], ['SO', 'Solothurn'],
			['SZ', 'Schwyz'], ['TG', 'Thurgau'], ['TI', 'Tessin'], ['UR', 'Uri'], ['VD', 'Waadt'], ['VS', 'Wallis'], ['ZG', 'Zug'], ['ZH', 'Zürich']]
	};
	var CH_NOT_GOODFRIDAY = ['TI', 'VS'];
	/**
	 * on:    regions where the holiday is active by default ('*' = whole country)
	 * offer: regions where it is listed but switched off by default (municipal or cantonal differences)
	 */
	var HOLIDAYS = [
		{ key: 'newyear', name: "New Year's Day", f: fixed(1, 1), on: { DE: '*', AT: '*', CH: '*' } },
		{ key: 'berchtold', name: "Berchtold's Day", f: fixed(1, 2), on: {}, offer: { CH: '*' } },
		{ key: 'epiphany', name: 'Epiphany', f: fixed(1, 6), on: { DE: ['BW', 'BY', 'ST'], AT: '*' }, offer: { CH: '*' } },
		{ key: 'womensday', name: "International Women's Day", f: fixed(3, 8), on: { DE: ['BE', 'MV'] } },
		{ key: 'goodfriday', name: 'Good Friday', f: easterOff(-2), on: { DE: '*', CH: 'notTIVS' }, offer: { AT: '*', CH: '*' } },
		{ key: 'eastermonday', name: 'Easter Monday', f: easterOff(1), on: { DE: '*', AT: '*', CH: '*' } },
		{ key: 'labour', name: 'Labour Day', f: fixed(5, 1), on: { DE: '*', AT: '*' }, offer: { CH: '*' } },
		{ key: 'ascension', name: 'Ascension Day', f: easterOff(39), on: { DE: '*', AT: '*', CH: '*' } },
		{ key: 'whitmonday', name: 'Whit Monday', f: easterOff(50), on: { DE: '*', AT: '*', CH: '*' } },
		{ key: 'corpuschristi', name: 'Corpus Christi', f: easterOff(60), on: { DE: ['BW', 'BY', 'HE', 'NW', 'RP', 'SL'], AT: '*' }, offer: { DE: ['SN', 'TH'], CH: '*' } },
		{ key: 'swissnational', name: 'Swiss National Day', f: fixed(8, 1), on: { CH: '*' } },
		{ key: 'assumption', name: 'Assumption Day', f: fixed(8, 15), on: { DE: ['SL', 'BY'], AT: '*' }, offer: { CH: '*' } },
		{ key: 'childrensday', name: "World Children's Day", f: fixed(9, 20), on: { DE: ['TH'] } },
		{ key: 'germanunity', name: 'German Unity Day', f: fixed(10, 3), on: { DE: '*' } },
		{ key: 'austrianational', name: 'Austrian National Day', f: fixed(10, 26), on: { AT: '*' } },
		{ key: 'reformation', name: 'Reformation Day', f: fixed(10, 31), on: { DE: ['BB', 'MV', 'SN', 'ST', 'TH', 'HB', 'HH', 'NI', 'SH'] } },
		{ key: 'allsaints', name: "All Saints' Day", f: fixed(11, 1), on: { DE: ['BW', 'BY', 'NW', 'RP', 'SL'], AT: '*' }, offer: { CH: '*' } },
		{ key: 'repentance', name: 'Day of Repentance and Prayer', f: repentance, on: { DE: ['SN'] } },
		{ key: 'immaculate', name: 'Immaculate Conception', f: fixed(12, 8), on: { AT: '*' }, offer: { CH: '*' } },
		{ key: 'christmas', name: 'Christmas Day', f: fixed(12, 25), on: { DE: '*', AT: '*', CH: '*' } },
		{ key: 'ststephen', name: "St. Stephen's Day", f: fixed(12, 26), on: { DE: '*', AT: '*', CH: '*' } }
	];
	function matches(rule, country, region) {
		if (!rule) { return false; }
		var r = rule[country];
		if (!r) { return false; }
		if (r === '*') { return true; }
		if (r === 'notTIVS') { return CH_NOT_GOODFRIDAY.indexOf(region) < 0; }
		return r.indexOf(region) >= 0;
	}
	/** All holidays offered for the location in one year, each with its date and whether it is active. */
	function holidaysFor(year, settings) {
		var country = settings.country, region = settings.region, ov = settings.holidayOverrides || {};
		var out = [];
		HOLIDAYS.forEach(function (h) {
			var def = matches(h.on, country, region), offered = def || matches(h.offer, country, region);
			if (!offered) { return; }
			var active = Object.prototype.hasOwnProperty.call(ov, h.key) ? !!ov[h.key] : def;
			out.push({ key: h.key, name: h.name, date: h.f(year), active: active, byDefault: def });
		});
		out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
		return out;
	}
	/** Single working days between an active holiday and the weekend. */
	function bridgeDays(year, settings) {
		var hs = holidaysFor(year, settings).filter(function (h) { return h.active; });
		var dates = {}; hs.forEach(function (h) { dates[h.date] = true; });
		var out = [];
		hs.forEach(function (h) {
			var wd = weekday(h.date), b = wd === 2 ? addDays(h.date, -1) : wd === 4 ? addDays(h.date, 1) : null;
			if (b && !dates[b] && parseYmd(b).y === year) { out.push({ date: b, holiday: h.name }); }
		});
		return out;
	}

	// ---------- time zones ----------
	function tzOffsetMin(tz, date) {
		var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
		var p = {}; f.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
		var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second);
		return Math.round((asUtc - date.getTime()) / 60000);
	}
	/** Wall-clock time (date + minutes after midnight) in a time zone -> Date (UTC instant). */
	function zonedToUtc(date, minutes, tz) {
		var p = parseYmd(date), guess = Date.UTC(p.y, p.m - 1, p.d, 0, minutes);
		var off = tzOffsetMin(tz, new Date(guess)), t = guess - off * 60000;
		var off2 = tzOffsetMin(tz, new Date(t));
		if (off2 !== off) { t = guess - off2 * 60000; }
		return new Date(t);
	}
	/** Date (UTC instant) -> { date, min } in a time zone. */
	function utcToZoned(dt, tz) {
		var off = tzOffsetMin(tz, dt), l = new Date(dt.getTime() + off * 60000);
		return { date: ymd(l.getUTCFullYear(), l.getUTCMonth() + 1, l.getUTCDate()), min: l.getUTCHours() * 60 + l.getUTCMinutes() };
	}

	var zoneCache = {};
	/**
	 * Standard and summer offset of a zone that follows the European rule (change on the last Sunday of March
	 * and October at 01:00 UTC), or null. Only for such zones the app can write a correct VTIMEZONE.
	 */
	function zoneRule(tz) {
		if (!tz) { return null; }
		if (tz in zoneCache) { return zoneCache[tz]; }
		var r = null;
		try {
			var std = tzOffsetMin(tz, new Date(Date.UTC(2027, 0, 15, 12))), dst = tzOffsetMin(tz, new Date(Date.UTC(2027, 6, 15, 12)));
			var ok = dst - std === 60 && tzOffsetMin(tz, new Date(Date.UTC(2027, 2, 28, 0, 30))) === std && tzOffsetMin(tz, new Date(Date.UTC(2027, 2, 28, 1, 30))) === dst
				&& tzOffsetMin(tz, new Date(Date.UTC(2027, 9, 31, 0, 30))) === dst && tzOffsetMin(tz, new Date(Date.UTC(2027, 9, 31, 1, 30))) === std;
			if (ok) { r = { std: std, dst: dst }; }
		} catch (e) { r = null; }
		zoneCache[tz] = r; return r;
	}
	function fmtOff(min) { var a = Math.abs(min); return (min < 0 ? '-' : '+') + pad(Math.floor(a / 60)) + pad(a % 60); }
	function vtimezone(tz, rule) {
		function hm(min) { return pad(Math.floor(min / 60)) + pad(min % 60) + '00'; }
		return ['BEGIN:VTIMEZONE', 'TZID:' + tz,
			'BEGIN:DAYLIGHT', 'TZOFFSETFROM:' + fmtOff(rule.std), 'TZOFFSETTO:' + fmtOff(rule.dst), 'DTSTART:19700329T' + hm(60 + rule.std), 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
			'BEGIN:STANDARD', 'TZOFFSETFROM:' + fmtOff(rule.dst), 'TZOFFSETTO:' + fmtOff(rule.std), 'DTSTART:19701025T' + hm(60 + rule.dst), 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
			'END:VTIMEZONE'];
	}
	function localStamp(dt, tz) { var z = utcToZoned(dt, tz); return z.date.replace(/-/g, '') + 'T' + pad(Math.floor(z.min / 60)) + pad(z.min % 60) + '00'; }

	// ---------- planning ----------
	function byId(list, id) { for (var i = 0; i < (list || []).length; i++) { if (list[i].id === id) { return list[i]; } } return null; }
	/** Map date -> reason for every day in [from, to] on which no slots may be created. */
	function blockedDays(cfg, practitionerId, from, to) {
		var out = {}, s = cfg.settings, y1 = parseYmd(from).y, y2 = parseYmd(to).y, y;
		for (y = y1; y <= y2; y++) {
			holidaysFor(y, s).forEach(function (h) { if (h.active && h.date >= from && h.date <= to) { out[h.date] = { kind: 'holiday', label: h.name }; } });
		}
		(s.closedDays || []).forEach(function (c) { if (c.date >= from && c.date <= to && !out[c.date]) { out[c.date] = { kind: 'closed', label: c.label || '' }; } });
		(cfg.vacations || []).forEach(function (v) {
			if (v.practitionerId && v.practitionerId !== practitionerId) { return; }
			var a = v.from > from ? v.from : from, b = v.to < to ? v.to : to;
			for (var j = toJd(a); j <= toJd(b); j++) { var d = fromJd(j), w = vacWindow(v, d); if (w && w[0] <= 0 && w[1] >= 1440 && !out[d]) { out[d] = { kind: 'vacation', label: v.label || '' }; } }
		});
		return out;
	}
	/** Minutes [from, to) of one day that a vacation covers, or null. Timed vacations start and end at a clock time. */
	function vacWindow(v, date) {
		if (date < v.from || date > v.to) { return null; }
		var timed = v.allDay === false;
		return [timed && date === v.from ? (+v.fromMin || 0) : 0, timed && date === v.to ? (+v.toMin || 1440) : 1440];
	}
	function vacWindows(cfg, practitionerId, date) {
		var out = []; (cfg.vacations || []).forEach(function (v) { if (v.practitionerId && v.practitionerId !== practitionerId) { return; } var w = vacWindow(v, date); if (w) { out.push(w); } });
		return out;
	}
	/** Turn adjoining slots into slots of another length; time left over at the end of a run stays empty. */
	function regroup(rows, duration) {
		var runs = [], cur = null, out = [];
		rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.startMin - b.startMin; }).forEach(function (r) {
			if (cur && cur.date === r.date && cur.end === r.startMin) { cur.end = r.endMin; } else { cur = { date: r.date, start: r.startMin, end: r.endMin }; runs.push(cur); }
		});
		runs.forEach(function (run) { for (var t = run.start; t + duration <= run.end; t += duration) { out.push({ date: run.date, startMin: t, endMin: t + duration }); } });
		return out;
	}
	/**
	 * The weekly pattern the slots of one week stand for: adjoining slots of the same type on a day become one block.
	 * slots: [{ date, startMin, endMin, typeCode }], types: [{ id, code }]. Returns { blocks: [{ weekday, start, end, typeId }], unknown }.
	 */
	function blocksFromSlots(slots, types) {
		var out = [], unknown = 0, cur = null;
		slots.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.startMin - b.startMin; }).forEach(function (s) {
			var t = types.filter(function (x) { return x.code === s.typeCode; })[0]; if (!t) { unknown++; cur = null; return; }
			if (cur && cur.date === s.date && cur.typeId === t.id && cur.endMin === s.startMin) { cur.endMin = s.endMin; return; }
			cur = { date: s.date, typeId: t.id, startMin: s.startMin, endMin: s.endMin }; out.push(cur);
		});
		return { blocks: out.map(function (b) { return { weekday: weekday(b.date), start: fromMin(b.startMin), end: fromMin(b.endMin), typeId: b.typeId }; }), unknown: unknown };
	}
	function mondayOf(s) { return addDays(s, 1 - weekday(s)); }
	function cycleLength(pattern) { return Math.max(1, Math.min(4, parseInt(pattern.cycle, 10) || 1)); }
	/**
	 * Which week of its cycle (1..n) a pattern is in on a date. Weeks are counted from the week of
	 * pattern.cycleStart, so the rhythm runs on across every turn of the year. Holidays and vacations do not shift it.
	 */
	function cycleWeek(pattern, date) {
		var n = cycleLength(pattern); if (n === 1) { return 1; }
		var anchor = isDate(pattern.cycleStart) ? pattern.cycleStart : '2024-01-01';
		var diff = Math.round((toJd(mondayOf(date)) - toJd(mondayOf(anchor))) / 7);
		return ((diff % n) + n) % n + 1;
	}
	/**
	 * Reduced staffing: n when every n-th slot is dropped for this practitioner, day and type, else 0.
	 * A rule holds practitionerIds (empty = everyone), from, to, weekdays (empty = every day), typeCode ('' = every type), every.
	 */
	function reductionN(cfg, practitionerId, date, typeCode) {
		var best = 0, wd = weekday(date);
		(cfg.reductions || []).forEach(function (r) {
			var n = parseInt(r.every, 10) || 0; if (n < 2 || date < r.from || date > r.to) { return; }
			if ((r.practitionerIds || []).length && r.practitionerIds.indexOf(practitionerId) < 0) { return; }
			if ((r.weekdays || []).length && r.weekdays.map(Number).indexOf(wd) < 0) { return; }
			if (r.typeCode && r.typeCode !== typeCode) { return; }
			if (!best || n < best) { best = n; }
		});
		return best;
	}
	/**
	 * Every n-th slot of each run of adjoining slots of one type on one day: [{ slot, run }].
	 * Used to thin out slots that are already in the calendar; counting matches planRollout for an untouched block.
	 */
	function thin(slots, n) {
		var runs = [], cur = null, out = [];
		slots.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.startMin - b.startMin; }).forEach(function (s) {
			if (cur && cur.date === s.date && cur.type === s.typeCode && cur.end === s.startMin) { cur.items.push(s); cur.end = s.endMin; } else { cur = { date: s.date, type: s.typeCode, end: s.endMin, items: [s] }; runs.push(cur); }
		});
		if (n >= 2) { runs.forEach(function (r) { r.items.forEach(function (s, i) { if ((i + 1) % n === 0) { out.push({ slot: s, run: r.items }); } }); }); }
		return out;
	}
	/** Minutes of a type at a practitioner: their own duration if they set one, otherwise the type's. */
	function durationFor(cfg, type, practId) {
		var p = practId ? byId(cfg.practitioners || [], practId) : null, own = p && p.durations ? +p.durations[type.id] : 0;
		return own > 0 ? own : +type.duration;
	}
	/** Slots a weekly pattern produces in [from, to], leaving out blocked days. */
	function planRollout(cfg, pattern, from, to) {
		var blocked = blockedDays(cfg, pattern.practitionerId, from, to), slots = [], skipped = [], seen = {}, partial = 0, reduced = 0;
		for (var j = toJd(from); j <= toJd(to); j++) {
			var d = fromJd(j), wd = weekday(d);
			var wk = cycleWeek(pattern, d);
			var blocks = (pattern.blocks || []).filter(function (b) { return +b.weekday === wd && (+b.week || 1) === wk; });
			if (!blocks.length) { continue; }
			if (blocked[d]) { if (!seen[d]) { seen[d] = 1; skipped.push({ date: d, kind: blocked[d].kind, label: blocked[d].label }); } continue; }
			var wins = vacWindows(cfg, pattern.practitionerId, d);
			blocks.forEach(function (b) {
				var type = byId(cfg.types, b.typeId); if (!type) { return; }
				var dur = durationFor(cfg, type, pattern.practitionerId), s = toMin(b.start), e = toMin(b.end);
				if (!(dur > 0)) { return; }
				var every = reductionN(cfg, pattern.practitionerId, d, type.code), k = 0;
				for (var t = s; t + dur <= e; t += dur) {
					k++; if (every && k % every === 0) { reduced++; continue; }
					var t2 = t + dur, hit = false;
					for (var w = 0; w < wins.length; w++) { if (t < wins[w][1] && t2 > wins[w][0]) { hit = true; } }
					if (hit) { partial++; } else { slots.push({ date: d, startMin: t, endMin: t2, typeId: type.id }); }
				}
			});
		}
		return { slots: slots, skipped: skipped, partial: partial, reduced: reduced };
	}

	// ---------- colours ----------
	var CSS3 = 'aliceblue:f0f8ff,antiquewhite:faebd7,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,blanchedalmond:ffebcd,burlywood:deb887,cornsilk:fff8dc,gainsboro:dcdcdc,honeydew:f0fff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,lemonchiffon:fffacd,lightblue:add8e6,lightcyan:e0ffff,lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightpink:ffb6c1,lightsalmon:ffa07a,lightskyblue:87cefa,lightsteelblue:b0c4de,lightyellow:ffffe0,linen:faf0e6,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,navajowhite:ffdead,oldlace:fdf5e6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee,palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,pink:ffc0cb,plum:dda0dd,powderblue:b0e0e6,seashell:fff5ee,silver:c0c0c0,skyblue:87ceeb,thistle:d8bfd8,wheat:f5deb3,whitesmoke:f5f5f5,red:ff0000,green:008000,blue:0000ff,yellow:ffff00,orange:ffa500,purple:800080,teal:008080,navy:000080,maroon:800000,olive:808000,gray:808080,black:000000,brown:a52a2a,crimson:dc143c,coral:ff7f50,tomato:ff6347,gold:ffd700,orchid:da70d6,violet:ee82ee,indigo:4b0082,turquoise:40e0d0,salmon:fa8072,sienna:a0522d,steelblue:4682b4,royalblue:4169e1,seagreen:2e8b57,forestgreen:228b22,darkgreen:006400,darkblue:00008b,darkred:8b0000,darkorange:ff8c00,slategray:708090,dimgray:696969,firebrick:b22222,chocolate:d2691e,peru:cd853f,tan:d2b48c,goldenrod:daa520,limegreen:32cd32,mediumseagreen:3cb371,cadetblue:5f9ea0,dodgerblue:1e90ff,cornflowerblue:6495ed,mediumpurple:9370db,slateblue:6a5acd,hotpink:ff69b4,deeppink:ff1493,darkviolet:9400d3,darkcyan:008b8b,darkkhaki:bdb76b,rosybrown:bc8f8f,sandybrown:f4a460,yellowgreen:9acd32,mediumaquamarine:66cdaa,darkseagreen:8fbc8f,mediumturquoise:48d1cc,darkslategray:2f4f4f,midnightblue:191970'
		.split(',').map(function (x) { var p = x.split(':'); return { name: p[0], rgb: hexToRgb('#' + p[1]) }; });
	function hexToRgb(hex) { var h = String(hex).replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
	function isHex(s) { return /^#[0-9a-fA-F]{6}$/.test(String(s)); }
	/** Nearest CSS3 colour name: the iCalendar COLOR property (RFC 7986) only takes names. */
	function nearestColorName(hex) {
		if (!isHex(hex)) { return 'lightblue'; }
		var c = hexToRgb(hex), best = null, bd = Infinity;
		CSS3.forEach(function (n) { var d = Math.pow(c[0] - n.rgb[0], 2) + Math.pow(c[1] - n.rgb[1], 2) + Math.pow(c[2] - n.rgb[2], 2); if (d < bd) { bd = d; best = n.name; } });
		return best;
	}
	/** Dark or light text for a background colour. */
	function textColorFor(hex) {
		if (!isHex(hex)) { return '#1B1F24'; }
		var c = hexToRgb(hex); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.6 ? '#1B1F24' : '#FFFFFF';
	}
	/** Pastel tones that are CSS colour names: the Calendar app only knows names, so each of these stays distinct there. */
	var PASTELS = [['Rose', '#FFB6C1'], ['Peach', '#FFDAB9'], ['Sand', '#FFE4B5'], ['Lemon', '#F0E68C'], ['Lime', '#98FB98'], ['Mint', '#7FFFD4'],
		['Turquoise', '#AFEEEE'], ['Aqua', '#ADD8E6'], ['Sky', '#87CEFA'], ['Steel', '#B0C4DE'], ['Lavender', '#E6E6FA'], ['Lilac', '#D8BFD8'],
		['Mallow', '#DDA0DD'], ['Blush', '#FFE4E1'], ['Wheat', '#F5DEB3'], ['Mist', '#D3D3D3']];

	// ---------- iCalendar ----------
	function esc(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
	function unesc(s) { return String(s).replace(/\\([\;,nN])/g, function (_, c) { return c === 'n' || c === 'N' ? '\n' : c; }); }
	function fold(line) {
		var out = '', len = 0;
		for (var i = 0; i < line.length; i++) {
			var code = line.charCodeAt(i), ch = line[i], b = code < 0x80 ? 1 : code < 0x800 ? 2 : 3;
			if (code >= 0xD800 && code <= 0xDBFF && i + 1 < line.length) { ch += line[++i]; b = 4; }
			if (len + b > 73) { out += '\r\n '; len = 1; }
			out += ch; len += b;
		}
		return out;
	}
	function utcStamp(dt) {
		return dt.getUTCFullYear() + pad(dt.getUTCMonth() + 1) + pad(dt.getUTCDate()) + 'T' + pad(dt.getUTCHours()) + pad(dt.getUTCMinutes()) + pad(dt.getUTCSeconds()) + 'Z';
	}
	// ---------- person template in the description ----------
	var FIELD_LABELS = { person: 'Name', firstName: 'Vorname', email: 'E-Mail', phone: 'Telefon', sms: 'SMS-Erinnerung', note: 'Anmerkung', reason: 'Grund' };
	var FIELD_ALIASES = { person: ['name', 'nachname', 'last name', 'surname'], firstName: ['vorname', 'first name', 'given name'], email: ['e-mail', 'email', 'mail'],
		phone: ['telefon', 'telefonnummer', 'phone', 'tel', 'mobil'], sms: ['sms-erinnerung', 'sms erinnerung', 'sms-reminder', 'sms reminder', 'sms'], note: ['anmerkung', 'anmerkungen', 'bemerkung', 'notiz', 'note', 'remark', 'comment'], reason: ['grund', 'reason'] };
	var YES = /^(ja|j|yes|y|x|1|true|oui|si|s\u00ED|tak)$/i;
	/** First name, then name: the order used in the title and in lists. */
	/** Phone number reduced to its digits, +49 and 0049 written as 0, for comparing. */
	function phoneKey(s) { var d = String(s || '').replace(/^\s*\+/, '00').replace(/\D/g, ''); return d.replace(/^0049/, '0'); }
	function nameKey(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
	/**
	 * The same person twice on the waiting list: same first and last name, or same first name and same phone number
	 * (a typo in the last name, or a married name). Members of a family sharing one phone have different first names.
	 */
	function sameWaiter(a, b) {
		var fa = nameKey(a.firstName), fb = nameKey(b.firstName);
		if (!fa || fa !== fb) { return false; }
		if (nameKey(a.person) && nameKey(a.person) === nameKey(b.person)) { return true; }
		var pa = phoneKey(a.phone); return pa.length >= 5 && pa === phoneKey(b.phone);
	}
	/** An open entry (waiting, or offered) of the same person in `rows`, if there is one. */
	function duplicateWaiter(w, rows) { return (rows || []).filter(function (x) { return x.uid !== w.uid && (x.status === 'wait' || x.status === 'offered') && sameWaiter(w, x); })[0] || null; }
	function fullName(ev) { return [ev.firstName, ev.person].filter(Boolean).join(' '); }
	/** The two fixed lines on top of the template: the link to the slot in VisitPlan and the required fields. */
	var LINK_LINE = '\u25B6 In VisitPlan bearbeiten: ', REQUIRED_LINE = 'Pflichtfelder: Name, Vorname, Telefon';
	/** Address that opens one slot in VisitPlan: #slot=practitioner/local date/UID. Empty without an app address. */
	function slotLink(ev) {
		if (!opts.appUrl || !ev.uid || !ev.practId || !ev.start) { return ''; }
		return opts.appUrl + '#slot=' + encodeURIComponent(ev.practId) + '/' + utcToZoned(ev.start, opts.zone || 'UTC').date + '/' + encodeURIComponent(ev.uid);
	}
	/** Practitioner, date and UID from such an address or its hash; null when it is none. */
	function parseSlotLink(s) {
		var m = /#slot=([^/]+)\/(\d{4}-\d{2}-\d{2})\/(.+)$/.exec(String(s || ''));
		try { return m ? { practId: decodeURIComponent(m[1]), date: m[2], uid: decodeURIComponent(m[3]) } : null; } catch (e) { return null; }
	}
	/** The template every slot carries in its description, so that it can be filled in right in the calendar; with a link, two fixed lines on top. */
	function describe(ev, link) {
		var L = FIELD_LABELS, lines = link ? [LINK_LINE + link, REQUIRED_LINE] : [];
		lines = lines.concat([L.person + ': ' + (ev.person || ''), L.firstName + ': ' + (ev.firstName || ''), L.email + ': ' + (ev.email || ''), L.phone + ': ' + (ev.phone || ''), L.sms + ': ' + (ev.sms ? 'ja' : 'nein'), L.note + ': ' + (ev.note || '')]);
		// why the slot does not take place; only present on dropped and cancelled slots
		if (ev.reason) { lines.push(L.reason + ': ' + ev.reason); }
		if (ev.notes) { lines.push('', ev.notes); }
		return lines.join('\n');
	}
	/** Read the template back: { found, fields, notes }. Lines that are not template fields are kept as notes. */
	function parseDescription(text) {
		var fields = {}, notes = [], found = false, link = false;
		String(text || '').split(/\r?\n/).forEach(function (line) {
			// the fixed lines on top are written anew each time, never kept as a note
			if (line.indexOf(LINK_LINE.trim()) >= 0 && /^\s*\u25B6/.test(line)) { link = true; return; }
			if (/^\s*Pflichtfelder\s*:/i.test(line)) { return; }
			var m = /^\s*([^:]{1,40}):\s*(.*)$/.exec(line), key = null;
			if (m) { var label = m[1].replace(/\*+\s*$/, '').trim().toLowerCase(); Object.keys(FIELD_ALIASES).forEach(function (k) { if (!key && (label === FIELD_LABELS[k].toLowerCase() || FIELD_ALIASES[k].indexOf(label) >= 0)) { key = k; } }); }
			if (key && !(key in fields)) { fields[key] = m[2].trim(); found = true; } else { notes.push(line); }
		});
		if (found) { fields.sms = YES.test(fields.sms || ''); }
		return { found: found, fields: fields, notes: notes.join('\n').trim(), link: link };
	}
	/**
	 * End of a reservation a service has put into the remark: "Reserviert bis DD.MM.YYYY HH:MM" (local time of the practice).
	 * Returns the moment as a Date, or null when the remark is not a reservation.
	 */
	function reservedUntil(note, zone) {
		var m = /^\s*(?:Reserviert bis|Reserved until)\s+(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})\b/i.exec(note || '');
		if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31 || +m[4] > 23 || +m[5] > 59) { return null; }
		try { return zonedToUtc(m[3] + '-' + m[2] + '-' + m[1], (+m[4]) * 60 + (+m[5]), zone || opts.zone); } catch (e) { return null; }
	}
	/** Title: code when free, "code: first name name" when booked, with the cancel prefix in front when marked. */
	function summaryFor(ev, cancelPrefix) {
		if (ev.kind !== 'slot') { return ev.label || ''; }
		var name = fullName(ev), t = ev.typeCode || '';
		// a code that ends in a colon ("KV:") gets no second one
		if (hasPerson(ev.state) && name) { t += (/:$/.test(t) ? ' ' : ': ') + name; if (opts.noteInTitle && ev.note) { t += '; ' + ev.note; } }
		var pre = ev.state === 'cancel' ? (cancelPrefix || 'ABSAGEN') : ev.state === 'off' ? opts.offPrefix : ev.state === 'cancelled' ? opts.donePrefix : '';
		return pre ? pre + ' \u00B7 ' + t : t;
	}
	/**
	 * Build the calendar entry. Slots carry UTC start/end (ev.start, ev.end as Date);
	 * all-day entries (holiday, closed, vacation) carry ev.date and ev.endDate (inclusive).
	 */
	function buildIcs(ev, cancelPrefix, now) {
		now = now || new Date();
		var timed = ev.kind === 'slot' || (ev.start && ev.end), rule = timed ? zoneRule(opts.zone) : null;
		var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'PRODID:-//VisitPlan//VisitPlan//EN'];
		if (rule) { L = L.concat(vtimezone(opts.zone, rule)); }
		L.push('BEGIN:VEVENT');
		L.push('UID:' + esc(ev.uid));
		L.push('DTSTAMP:' + utcStamp(now));
		L.push('LAST-MODIFIED:' + utcStamp(now));
		if (timed && rule) {
			// local time with its zone, so that the Calendar app shows the time of the practice in its editor
			L.push('DTSTART;TZID=' + opts.zone + ':' + localStamp(ev.start, opts.zone)); L.push('DTEND;TZID=' + opts.zone + ':' + localStamp(ev.end, opts.zone));
		} else if (timed) {
			L.push('DTSTART:' + utcStamp(ev.start)); L.push('DTEND:' + utcStamp(ev.end));
		} else {
			L.push('DTSTART;VALUE=DATE:' + ev.date.replace(/-/g, ''));
			L.push('DTEND;VALUE=DATE:' + addDays(ev.endDate || ev.date, 1).replace(/-/g, ''));
			L.push('TRANSP:TRANSPARENT');
		}
		L.push('SUMMARY:' + esc(summaryFor(ev, cancelPrefix)));
		L.push('STATUS:CONFIRMED');
		if (ev.kind === 'slot') { L.push('DESCRIPTION:' + esc(describe(hasPerson(ev.state) ? ev : { notes: ev.notes, reason: ev.state === 'off' ? ev.reason : '' }, slotLink(ev)))); } else if (ev.description) { L.push('DESCRIPTION:' + esc(ev.description)); }
		if (ev.location) { L.push('LOCATION:' + esc(ev.location)); }
		L.push('X-VISITPLAN-KIND:' + esc(ev.kind));
		if (ev.practId) { L.push('X-VISITPLAN-PRACTITIONER:' + esc(ev.practId)); }
		if (ev.ref) { L.push('X-VISITPLAN-REF:' + esc(ev.ref)); }
		if (ev.batch) { L.push('X-VISITPLAN-BATCH:' + esc(ev.batch)); }
		if (ev.kind === 'slot') {
			L.push('CATEGORIES:' + esc(ev.typeCode || ''));
			// shown colour: the one of the state when the slot does not take place, else the one of the type; the type colour is kept beside it
			var shown = ev.state === 'off' ? opts.offColor : ev.state === 'cancel' ? opts.cancelColor : ev.state === 'cancelled' ? opts.doneColor : ev.colorHex;
			if (!isHex(shown)) { shown = ev.colorHex; }
			if (isHex(shown)) { L.push('COLOR:' + nearestColorName(shown)); }
			if (isHex(ev.colorHex)) { L.push('X-VISITPLAN-COLOR:' + ev.colorHex.toUpperCase()); }
			if (ev.state === 'off' || ev.state === 'cancelled') { L.push('TRANSP:TRANSPARENT'); }
			if (ev.state !== 'free' && ev.state !== 'booked') { if (ev.reason) { L.push('X-VISITPLAN-REASON:' + esc(ev.reason)); } if (ev.offRef) { L.push('X-VISITPLAN-OFFREF:' + esc(ev.offRef)); } }
			L.push('X-VISITPLAN-STATE:' + esc(ev.state || 'free'));
			if ((ev.state || 'free') === 'free' && ev.freed) { L.push('X-VISITPLAN-FREED:' + esc(ev.freed)); }
			if ((ev.state || 'free') === 'free' && ev.freedBy) { L.push('X-VISITPLAN-FREED-BY:' + esc(ev.freedBy)); }
			L.push('X-VISITPLAN-TYPE:' + esc(ev.typeCode || ''));
			L.push('X-VISITPLAN-PAID:' + (ev.paid ? '1' : '0'));
			if (hasPerson(ev.state)) {
				// a booked appointment of a chain: the chain it belongs to and its step; a free slot belongs to no chain
				if (ev.chain) { L.push('X-VISITPLAN-CHAIN:' + esc(ev.chain)); if (ev.step) { L.push('X-VISITPLAN-STEP:' + esc(String(ev.step))); } }
				if (ev.person) { L.push('X-VISITPLAN-PERSON:' + esc(ev.person)); }
				if (ev.firstName) { L.push('X-VISITPLAN-FIRSTNAME:' + esc(ev.firstName)); }
				L.push('X-VISITPLAN-SMS:' + (ev.sms ? '1' : '0'));
				if (ev.note) { L.push('X-VISITPLAN-NOTE:' + esc(ev.note)); }
				if (ev.email) { L.push('X-VISITPLAN-EMAIL:' + esc(ev.email)); }
				if (ev.phone) { L.push('X-VISITPLAN-PHONE:' + esc(ev.phone)); }
			}
		}
		// everything VisitPlan does not write itself stays as it was read: properties of other services, reminders, attendees
		(ev.extra || []).forEach(function (line) { L.push(line); });
		L.push('END:VEVENT', 'END:VCALENDAR');
		return L.map(fold).join('\r\n') + '\r\n';
	}
	/** Properties VisitPlan writes itself. Every other line of an entry is foreign and is kept when the entry is rewritten. */
	var OWN = { UID: 1, DTSTAMP: 1, 'LAST-MODIFIED': 1, DTSTART: 1, DTEND: 1, DURATION: 1, SUMMARY: 1, STATUS: 1, DESCRIPTION: 1, LOCATION: 1, CATEGORIES: 1, COLOR: 1, TRANSP: 1 };
	function isOwn(name) { return OWN[name] === 1 || name.indexOf('X-VISITPLAN-') === 0; }
	/**
	 * Parse VEVENTs into { NAME: { value, params } } maps. `_extra` holds the unfolded lines VisitPlan does not own,
	 * including nested components such as reminders (VALARM), in their original order.
	 */
	function parseIcs(text, comp) {
		var lines = String(text).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/), evs = [], cur = null, depth = 0, compName = typeof comp === 'string' && comp ? comp : 'VEVENT';
		lines.forEach(function (line) {
			if (!cur) { if (line === 'BEGIN:' + compName) { cur = {}; Object.defineProperty(cur, '_extra', { value: [], enumerable: false }); depth = 0; } return; }
			if (depth === 0 && line === 'END:' + compName) { evs.push(cur); cur = null; return; }
			if (/^BEGIN:/i.test(line)) { depth++; cur._extra.push(line); return; }
			if (depth > 0) { cur._extra.push(line); if (/^END:/i.test(line)) { depth--; } return; }
			var i = line.indexOf(':'); if (i < 0) { return; }
			var head = line.substr(0, i).split(';'), name = head[0].toUpperCase(), params = {};
			head.slice(1).forEach(function (p) { var k = p.indexOf('='); if (k > 0) { params[p.substr(0, k).toUpperCase()] = p.substr(k + 1).replace(/^"|"$/g, ''); } });
			if (!isOwn(name)) { cur._extra.push(line); }
			if (!cur[name]) { cur[name] = { value: line.substr(i + 1), params: params }; }
		});
		return evs;
	}
	function parseDt(prop, tz) {
		if (!prop) { return null; }
		var v = prop.value, m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
		if (!m) { return null; }
		var date = m[1] + '-' + m[2] + '-' + m[3];
		if (m[4] === undefined) { return { allDay: true, date: date }; }
		var min = (+m[4]) * 60 + (+m[5]);
		if (m[7]) { return { allDay: false, utc: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))) }; }
		var zone = prop.params.TZID || tz, dt;
		try { dt = zonedToUtc(date, min, zone); } catch (e) { dt = zonedToUtc(date, min, tz); }
		return { allDay: false, utc: dt };
	}
	/**
	 * The person a title names when it is more than the short code: "CODE: first name name", "CODE first name name; remark"
	 * or any other text. The last word is the name, the words before it the first name. Null when the title is just the code.
	 */
	function nameFromTitle(title, code, cancelPrefix) {
		var t = String(title || '').trim(), pre = (cancelPrefix || 'ABSAGEN') + ' \u00B7 ';
		if (t.indexOf(pre) === 0) { t = t.substr(pre.length).trim(); }
		if (code && t.toLowerCase().indexOf(String(code).toLowerCase()) === 0 && !/^[A-Za-z0-9\u00C0-\u024F]/.test(t.substr(code.length))) { t = t.substr(code.length); }
		t = t.replace(/^[\s:\-\u2013\u00B7,]+/, '').trim();
		if (!t) { return null; }
		var i = t.indexOf(';'), note = i >= 0 ? t.substr(i + 1).trim() : '', words = (i >= 0 ? t.substr(0, i) : t).trim().split(/\s+/).filter(Boolean);
		if (!words.length) { return null; }
		return { person: words[words.length - 1], firstName: words.slice(0, -1).join(' '), note: note };
	}
	/** VisitPlan entry from a parsed VEVENT, or null when it is not one of ours. */
	function eventToObj(v, tz, cancelPrefix) {
		if (!v['X-VISITPLAN-KIND']) { return null; }
		function g(n) { return v[n] ? unesc(v[n].value) : ''; }
		var s = parseDt(v.DTSTART, tz), e = parseDt(v.DTEND, tz);
		if (!s) { return null; }
		var o = { uid: g('UID'), kind: g('X-VISITPLAN-KIND'), practId: g('X-VISITPLAN-PRACTITIONER'), ref: g('X-VISITPLAN-REF'), batch: g('X-VISITPLAN-BATCH'),
			label: g('SUMMARY'), description: g('DESCRIPTION'), location: g('LOCATION'), extra: (v._extra || []).slice() };
		if (o.kind === 'slot') {
			if (s.allDay) { return null; }
			o.start = s.utc; o.end = e && !e.allDay ? e.utc : new Date(s.utc.getTime() + 20 * 60000);
			o.state = g('X-VISITPLAN-STATE') || 'free'; o.typeCode = g('X-VISITPLAN-TYPE') || g('CATEGORIES');
			o.paid = g('X-VISITPLAN-PAID') === '1'; o.colorHex = g('X-VISITPLAN-COLOR');
			o.person = g('X-VISITPLAN-PERSON'); o.firstName = g('X-VISITPLAN-FIRSTNAME'); o.email = g('X-VISITPLAN-EMAIL'); o.phone = g('X-VISITPLAN-PHONE'); o.sms = g('X-VISITPLAN-SMS') === '1'; o.note = g('X-VISITPLAN-NOTE'); o.reason = g('X-VISITPLAN-REASON'); o.offRef = g('X-VISITPLAN-OFFREF');
			// The description is what people edit in the calendar app, so it wins over the hidden fields.
			o.freed = g('X-VISITPLAN-FREED'); o.freedBy = g('X-VISITPLAN-FREED-BY');
			o.chain = g('X-VISITPLAN-CHAIN'); o.step = parseInt(g('X-VISITPLAN-STEP'), 10) || 0;
			// left over on a slot that is no longer free: the name of whoever cancelled must not stay in the next booking
			var leftover = !!(o.freed || o.freedBy);
			var pd = parseDescription(o.description), changed = false, st = o.state;
			o.notes = pd.found ? pd.notes : o.description;
			/** noLink: the template lacks the link to VisitPlan; such slots are rewritten when shown, if they lie in the future. */
			o.noLink = pd.found && !pd.link;
			if (pd.found) {
				['person', 'firstName', 'email', 'phone', 'note'].forEach(function (k) { var val = pd.fields[k] || ''; if (st !== 'free' || val) { if (val !== o[k]) { changed = true; } o[k] = val; } });
				if (!('note' in pd.fields)) { changed = true; }
				if (pd.fields.sms !== o.sms && (st !== 'free' || pd.fields.sms)) { changed = true; o.sms = pd.fields.sms; }
				if ('reason' in pd.fields && pd.fields.reason !== o.reason) { changed = true; o.reason = pd.fields.reason; }
			}
			var has = !!(o.person || o.firstName);
			// A free slot whose title was changed in the calendar: somebody typed the name there instead of into the template.
			// Only when VisitPlan itself last wrote the slot as free; a booked slot with an emptied template is a release.
			if (!has && o.state === 'free') {
				var tn = nameFromTitle(o.label, o.typeCode, cancelPrefix);
				if (tn) { o.person = tn.person; o.firstName = tn.firstName; if (tn.note && !o.note) { o.note = tn.note; } has = true; changed = true; }
			}
			// a name in a dropped slot: somebody booked it after all, so it has to be cancelled
			if (st === 'free' && has) { st = 'booked'; } else if (st === 'off' && has) { st = 'cancel'; } else if (st !== 'free' && st !== 'off' && !has) { st = 'free'; }
			if (!hasPerson(st)) { o.person = ''; o.firstName = ''; o.email = ''; o.phone = ''; o.sms = false; o.note = ''; }
			if (st === 'free' || st === 'booked') { if (o.reason) { changed = true; } o.reason = ''; o.offRef = ''; }
			/** dirty: the entry was changed outside VisitPlan (or predates the template) and should be written back in full. */
			// a booked slot that became free: a patient cancelled; the moment lets the slot be offered to someone on the waiting list
			if (o.state === 'booked' && st === 'free') { o.freed = utcStamp(new Date()); }
			if (st !== 'free') { if (leftover) { changed = true; } o.freed = ''; o.freedBy = ''; }
			o.dirty = st !== o.state || changed || !pd.found; o.state = st;
			if (cancelPrefix !== undefined && o.label !== summaryFor(o, cancelPrefix)) { o.dirty = true; }
			// written in UTC by an older version although the zone can be written now
			if (zoneRule(opts.zone) && /Z$/.test(v.DTSTART.value)) { o.dirty = true; }
			var z = utcToZoned(o.start, tz), z2 = utcToZoned(o.end, tz);
			o.date = z.date; o.startMin = z.min; o.endMin = z2.min;
		} else if (s.allDay) {
			o.date = s.date; o.endDate = e && e.allDay ? addDays(e.date, -1) : o.date;
		} else {
			o.start = s.utc; o.end = e && !e.allDay ? e.utc : s.utc;
			o.date = utcToZoned(o.start, tz).date; o.endDate = utcToZoned(new Date(Math.max(o.start.getTime(), o.end.getTime() - 1000)), tz).date;
		}
		return o;
	}
	/** Blocks of a weekly pattern that overlap on the same weekday of the same week of the cycle, as pairs [a, b]. They are only warned about, not refused. */
	function overlappingBlocks(blocks) {
		var out = [], bs = (blocks || []).filter(function (b) { return b.start && b.end && toMin(b.end) > toMin(b.start); });
		bs.forEach(function (a, i) { bs.slice(i + 1).forEach(function (b) {
			if ((+a.week || 1) === (+b.week || 1) && +a.weekday === +b.weekday && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end)) { out.push([a, b]); }
		}); });
		return out;
	}
	// ---------- waiting list (Nachrückliste): one task (VTODO) per person waiting for an earlier slot ----------
	var WAIT_STATUS = { wait: 'NEEDS-ACTION', offered: 'IN-PROCESS', booked: 'COMPLETED', gone: 'CANCELLED' };
	var CONSENT = { viaMail: 'Angebot per Mail', viaSms: 'Angebot per SMS' };
	/** First word of the title of a waiting-list entry, German like the other fixed words in the calendar. */
	var WAIT_TITLE = 'Nachrücker';
	function ymdCompact(d) { return String(d || '').replace(/-/g, ''); }
	function dateFromCompact(v) { var m = /^(\d{4})(\d{2})(\d{2})/.exec(v || ''); return m ? m[1] + '-' + m[2] + '-' + m[3] : ''; }
	function stampToDate(v) { var m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(v || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : null; }
	/** Waiting-list entry from a parsed VTODO, or null when it is not one of ours. The description wins over the hidden fields. */
	/** Lines of a VTODO that buildTodo writes itself besides OWN; they must not come back through `extra`, or they would be there twice. */
	var TODO_OWN = /^(CREATED|DUE|PRIORITY|PERCENT-COMPLETE|COMPLETED)[;:]/i;
	function todoToObj(v) {
		if (!v || !v['X-VISITPLAN-KIND'] || unesc(v['X-VISITPLAN-KIND'].value) !== 'waiter') { return null; }
		function g(n) { return v[n] ? unesc(v[n].value) : ''; }
		var status = 'wait', st = g('STATUS').toUpperCase();
		Object.keys(WAIT_STATUS).forEach(function (k) { if (WAIT_STATUS[k] === st) { status = k; } });
		var prio = +g('PRIORITY');
		var w = { uid: g('UID'), status: status, practId: g('X-VISITPLAN-PRACTITIONER'), typeCode: g('X-VISITPLAN-TYPE'), from: dateFromCompact(g('DTSTART')), to: dateFromCompact(g('DUE')),
			urgent: prio >= 1 && prio <= 4, created: stampToDate(g('CREATED')), offer: g('X-VISITPLAN-OFFER'), offerUntil: stampToDate(g('X-VISITPLAN-OFFER-UNTIL')),
			declined: g('X-VISITPLAN-DECLINED').split(/[\s,]+/).filter(Boolean), booked: g('X-VISITPLAN-BOOKED'), moved: g('X-VISITPLAN-MOVED'), by: g('X-VISITPLAN-BY'), extra: (v._extra || []).filter(function (line) { return !TODO_OWN.test(line); }) };
		var pd = parseDescription(g('DESCRIPTION')), f = pd.fields, rest = [];
		['person', 'firstName', 'email', 'phone', 'note'].forEach(function (k) { w[k] = f[k] || ''; });
		w.viaMail = false; w.viaSms = false;
		pd.notes.split('\n').forEach(function (line) {
			var m = /^\s*(Angebot per Mail|Angebot per SMS)\s*:\s*(.*)$/i.exec(line);
			if (m) { w[/mail/i.test(m[1]) ? 'viaMail' : 'viaSms'] = YES.test(m[2].trim()); } else { rest.push(line); }
		});
		w.notes = rest.join('\n').trim();
		// entries of earlier versions carry a title without the word "Nachrücker"; they are rewritten when read
		w.dirty = g('SUMMARY') !== todoSummary(w);
		return w;
	}
	/** Title of a waiting-list entry: in the Calendar and Tasks apps it must be clear that this is no slot. */
	function todoSummary(w) { return WAIT_TITLE + ' ' + (w.typeCode || '') + ': ' + fullName(w); }
	function describeWaiter(w) {
		var L = FIELD_LABELS, lines = [L.person + ': ' + (w.person || ''), L.firstName + ': ' + (w.firstName || ''), L.phone + ': ' + (w.phone || ''), L.email + ': ' + (w.email || ''),
			CONSENT.viaMail + ': ' + (w.viaMail ? 'ja' : 'nein'), CONSENT.viaSms + ': ' + (w.viaSms ? 'ja' : 'nein'), L.note + ': ' + (w.note || '')];
		if (w.notes) { lines.push('', w.notes); }
		return lines.join('\n');
	}
	/** The waiting-list entry as a VTODO. Lines VisitPlan does not own stay as they were read. */
	function buildTodo(w, now) {
		now = now || new Date();
		var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'PRODID:-//VisitPlan//VisitPlan//EN', 'BEGIN:VTODO', 'UID:' + esc(w.uid), 'DTSTAMP:' + utcStamp(now), 'LAST-MODIFIED:' + utcStamp(now),
			'CREATED:' + utcStamp(w.created || now), 'SUMMARY:' + esc(todoSummary(w))];
		if (w.from) { L.push('DTSTART;VALUE=DATE:' + ymdCompact(w.from)); }
		if (w.to) { L.push('DUE;VALUE=DATE:' + ymdCompact(w.to)); }
		L.push('PRIORITY:' + (w.urgent ? 1 : 5), 'STATUS:' + WAIT_STATUS[w.status || 'wait'], 'DESCRIPTION:' + esc(describeWaiter(w)), 'X-VISITPLAN-KIND:waiter', 'X-VISITPLAN-TYPE:' + esc(w.typeCode || ''));
		if (w.practId) { L.push('X-VISITPLAN-PRACTITIONER:' + esc(w.practId)); }
		if (w.status === 'offered' && w.offer) { L.push('X-VISITPLAN-OFFER:' + esc(w.offer)); if (w.offerUntil) { L.push('X-VISITPLAN-OFFER-UNTIL:' + utcStamp(w.offerUntil)); } }
		if ((w.declined || []).length) { L.push('X-VISITPLAN-DECLINED:' + w.declined.join(' ')); }
		if (w.status === 'booked' && w.booked) { L.push('X-VISITPLAN-BOOKED:' + esc(w.booked)); }
		if (w.status === 'gone' && w.moved) { L.push('X-VISITPLAN-MOVED:' + esc(w.moved)); }
		if (w.status === 'booked' || w.status === 'gone') { L.push('PERCENT-COMPLETE:100', 'COMPLETED:' + utcStamp(now)); }
		if (w.by) { L.push('X-VISITPLAN-BY:' + esc(w.by)); }
		(w.extra || []).filter(function (line) { return !TODO_OWN.test(line); }).forEach(function (line) { L.push(line); });
		L.push('END:VTODO', 'END:VCALENDAR');
		return L.map(fold).join('\r\n') + '\r\n';
	}
	/**
	 * Who on the waiting list fits a free slot, best first. The type must match and the slot lie in the wished period.
	 * Up to 72 hours before the slot any practitioner will do, after that only the one the person is waiting for.
	 * Urgent ones first, then whoever waits longest. A slot someone declined is not offered to them again.
	 */
	function matchWaiters(slot, waiters, nowMs) {
		var soon = slot.start.getTime() - nowMs <= 72 * 3600000;
		return (waiters || []).filter(function (w) {
			return w.status === 'wait' && w.typeCode === slot.typeCode && (!w.from || slot.date >= w.from) && (!w.to || slot.date <= w.to)
				&& w.declined.indexOf(slot.uid) < 0 && (soon || !w.practId || w.practId === slot.practId);
		}).sort(function (a, b) { return (a.urgent === b.urgent ? 0 : a.urgent ? -1 : 1) || ((a.created ? a.created.getTime() : 0) - (b.created ? b.created.getTime() : 0)); });
	}
	/**
	 * Free slots a waiting-list entry could get, earliest first, for "Find a slot" in the waiting list.
	 * The same rules as matchWaiters, seen from the person: type, wished period, not declined, the practitioner
	 * they wait for (anyone within 72 hours, anyone at all when they wait for no one). Slots that were never
	 * booked count too; the reception decides. Past slots and slots that are not free never do.
	 */
	function slotsForWaiter(w, slots, nowMs) {
		return (slots || []).filter(function (s) {
			var t = s.start.getTime();
			return s.state === 'free' && t > nowMs && s.typeCode === w.typeCode && (!w.from || s.date >= w.from) && (!w.to || s.date <= w.to)
				&& (w.declined || []).indexOf(s.uid) < 0 && (!w.practId || w.practId === s.practId || t - nowMs <= 72 * 3600000);
		}).sort(function (a, b) { return a.start - b.start; });
	}
	/**
	 * Free slots near a target date for a follow-up or a step of a chain: free, not begun, of the type, of one of the
	 * practitioners (none given: any), at most `tol` days from the target; nearest day first, then earliest time.
	 */
	function slotsNear(target, tol, typeCode, practIds, slots, nowMs) {
		var t0 = Date.parse(target + 'T00:00:00Z');
		function dist(d) { return Math.abs(Date.parse(d + 'T00:00:00Z') - t0) / 86400000; }
		return (slots || []).filter(function (s) {
			return s.state === 'free' && s.start.getTime() > nowMs && s.typeCode === typeCode && (!practIds || !practIds.length || practIds.indexOf(s.practId) >= 0) && dist(s.date) <= tol;
		}).sort(function (a, b) { return dist(a.date) - dist(b.date) || a.start - b.start; });
	}
	/** Target date of each step after the first: the date of the step before (as chosen) plus the step's days. */
	function chainTarget(prevDate, step) { return addDays(prevDate, Math.max(0, parseInt(step.afterDays, 10) || 0)); }
	/** End of the time to answer an offer: 24 hours when the slot is more than 3 days away, 4 hours from 1 to 3 days, 1 hour under a day; never after the slot starts. */
	function offerDeadline(start, nowMs) {
		var left = start.getTime() - nowMs, h = left > 72 * 3600000 ? 24 : left >= 24 * 3600000 ? 4 : 1;
		return new Date(Math.min(nowMs + h * 3600000, start.getTime()));
	}
	/** The remark that holds a slot: "Reserviert bis DD.MM.YYYY HH:MM" in local time, as reservedUntil reads it. */
	function reservedNote(until, zone) { var z = utcToZoned(until, zone || opts.zone || 'UTC'), p = parseYmd(z.date); return 'Reserviert bis ' + pad(p.d) + '.' + pad(p.m) + '.' + p.y + ' ' + fromMin(z.min); }
	function parseDuration(s) {
		var m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s || '');
		return m ? (((+m[1] || 0) * 7 + (+m[2] || 0)) * 86400 + (+m[3] || 0) * 3600 + (+m[4] || 0) * 60 + (+m[5] || 0)) * 1000 : 0;
	}
	/** Name and first name from free text: "Name, first name" when there is a comma, else the last word is the name. */
	function personFromText(text) {
		var t = String(text || '').replace(/\s+/g, ' ').trim(), i = t.indexOf(',');
		if (!t) { return { person: '', firstName: '' }; }
		if (i >= 0) { return { person: t.substr(0, i).trim(), firstName: t.substr(i + 1).trim() }; }
		var w = t.split(' '); return { person: w[w.length - 1], firstName: w.slice(0, -1).join(' ') };
	}
	/**
	 * What an entry that is not VisitPlan's own would become when it is imported as a slot.
	 * rules: [{ text, typeCode }], tried in order; a rule fits when the title starts with its text (case ignored,
	 * a separator at the end of the text does not count) and no letter or digit follows. The rest of the title is the person. Without a fitting rule the default type is used
	 * and the whole title is the person. Returns null for VisitPlan's own entries, all-day and cancelled entries.
	 */
	function importEntry(v, tz, rules, defaultCode) {
		if (v['X-VISITPLAN-KIND']) { return null; }
		if (v.STATUS && v.STATUS.value.toUpperCase() === 'CANCELLED') { return null; }
		var s = parseDt(v.DTSTART, tz); if (!s || s.allDay) { return null; }
		var e = parseDt(v.DTEND, tz), end = e && !e.allDay ? e.utc : new Date(s.utc.getTime() + parseDuration(v.DURATION && v.DURATION.value));
		if (!(end > s.utc)) { return null; }
		var title = v.SUMMARY ? unesc(v.SUMMARY.value).replace(/\s+/g, ' ').trim() : '', low = title.toLowerCase(), code = '', rest = title, matched = false;
		(rules || []).some(function (r) {
			// the rule counts without its own separator, so "KV:" fits "KV:Muster", "KV: Muster" and "KV Muster" alike
			var t = String(r.text || '').toLowerCase().replace(/[\s:\-\u2013\u00B7,.;]+$/, '').trim(); if (!t || low.indexOf(t) !== 0 || /^[a-z0-9\u00C0-\u024F]/i.test(title.substr(t.length))) { return false; }
			code = r.typeCode; rest = title.substr(t.length); matched = true; return true;
		});
		if (!matched) { code = defaultCode || ''; }
		var semi = rest.indexOf(';'), note = semi >= 0 ? rest.substr(semi + 1).trim() : '', who = personFromText((semi >= 0 ? rest.substr(0, semi) : rest).replace(/^[\s:\-\u2013\u00B7,]+/, ''));
		var z = utcToZoned(s.utc, tz), z2 = utcToZoned(end, tz);
		return { uid: v.UID ? unesc(v.UID.value) : '', title: title, start: s.utc, end: end, date: z.date, startMin: z.min, endMin: z2.date === z.date ? z2.min : 1440,
			typeCode: code, matched: matched, person: who.person, firstName: who.firstName, note: note, description: v.DESCRIPTION ? unesc(v.DESCRIPTION.value) : '', location: v.LOCATION ? unesc(v.LOCATION.value) : '' };
	}
	/** Busy times of entries that are not VisitPlan's own: timed, not cancelled, not marked as free time. */
	function foreignBusy(vevents, tz) {
		var out = [];
		vevents.forEach(function (v) {
			if (v['X-VISITPLAN-KIND']) { return; }
			if (v.STATUS && v.STATUS.value.toUpperCase() === 'CANCELLED') { return; }
			if (v.TRANSP && v.TRANSP.value.toUpperCase() === 'TRANSPARENT') { return; }
			var s = parseDt(v.DTSTART, tz); if (!s || s.allDay) { return; }
			var e = parseDt(v.DTEND, tz), end = e && !e.allDay ? e.utc : new Date(s.utc.getTime() + parseDuration(v.DURATION && v.DURATION.value));
			if (end > s.utc) { out.push({ start: s.utc, end: end, label: v.SUMMARY ? unesc(v.SUMMARY.value) : '' }); }
		});
		return out;
	}

	VP.core = { pad: pad, ymd: ymd, parseYmd: parseYmd, toJd: toJd, fromJd: fromJd, addDays: addDays, weekday: weekday, isDate: isDate, toMin: toMin, fromMin: fromMin,
		easter: easter, REGIONS: REGIONS, holidaysFor: holidaysFor, bridgeDays: bridgeDays, tzOffsetMin: tzOffsetMin, zonedToUtc: zonedToUtc, utcToZoned: utcToZoned,
		byId: byId, blockedDays: blockedDays, planRollout: planRollout, setOptions: setOptions, zoneRule: zoneRule, reductionN: reductionN, thin: thin, vacWindow: vacWindow, regroup: regroup, mondayOf: mondayOf, cycleLength: cycleLength, cycleWeek: cycleWeek, foreignBusy: foreignBusy, nearestColorName: nearestColorName, textColorFor: textColorFor, isHex: isHex, PASTELS: PASTELS,
		summaryFor: summaryFor, fullName: fullName, phoneKey: phoneKey, sameWaiter: sameWaiter, duplicateWaiter: duplicateWaiter, describe: describe, parseDescription: parseDescription, buildIcs: buildIcs, parseIcs: parseIcs, eventToObj: eventToObj, utcStamp: utcStamp, blocksFromSlots: blocksFromSlots, importEntry: importEntry, personFromText: personFromText, reservedUntil: reservedUntil, nameFromTitle: nameFromTitle, hasPerson: hasPerson, slotLink: slotLink, parseSlotLink: parseSlotLink, overlappingBlocks: overlappingBlocks, todoToObj: todoToObj, todoSummary: todoSummary, buildTodo: buildTodo, matchWaiters: matchWaiters, slotsForWaiter: slotsForWaiter, durationFor: durationFor, slotsNear: slotsNear, chainTarget: chainTarget, offerDeadline: offerDeadline, reservedNote: reservedNote, WAIT_STATUS: WAIT_STATUS, DISPLAY: DISPLAY };
})(typeof window !== 'undefined' ? window : globalThis);
