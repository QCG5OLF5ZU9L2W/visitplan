/* VisitPlan – generated from src/core.js, src/dav.js, src/ui.js by tools/build.js. Edit the sources, not this file. SPDX-License-Identifier: AGPL-3.0-or-later */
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

/**
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * VisitPlan CalDAV access. All calendar reads and writes go through Nextcloud's own
 * CalDAV endpoint with the session of the signed-in user, so Nextcloud alone decides
 * what that user may see or change.
 */
(function (root) {
	'use strict';
	var VP = root.VisitPlan = root.VisitPlan || {};
	var NS = { d: 'DAV:', c: 'urn:ietf:params:xml:ns:caldav', a: 'http://apple.com/ns/ical/', o: 'http://owncloud.org/ns' };
	var uid = '';

	function oc() { return root.OC || {}; }
	function rootPath() { var o = oc(); return typeof o.getRootPath === 'function' ? o.getRootPath() : (o.webroot || ''); }
	function home() { return rootPath() + '/remote.php/dav/calendars/' + encodeURIComponent(uid) + '/'; }
	function xmlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

	function req(method, url, opts) {
		opts = opts || {};
		var h = { requesttoken: oc().requestToken || '', 'X-Requested-With': 'XMLHttpRequest' }, k;
		for (k in (opts.headers || {})) { h[k] = opts.headers[k]; }
		return fetch(url, { method: method, headers: h, body: opts.body, credentials: 'same-origin' }).then(function (r) {
			return r.text().then(function (t) { return { status: r.status, text: t, etag: r.headers.get('ETag') }; });
		});
	}
	function fail(what, res) { var e = new Error(what + ' (HTTP ' + res.status + ')'); e.status = res.status; return e; }
	function responses(text) {
		var doc = new DOMParser().parseFromString(text, 'application/xml');
		return Array.prototype.slice.call(doc.getElementsByTagNameNS(NS.d, 'response'));
	}
	function first(node, ns, name) { var l = node.getElementsByTagNameNS(ns, name); return l.length ? l[0] : null; }
	function textOf(node, ns, name) { var n = first(node, ns, name); return n ? (n.textContent || '').trim() : ''; }

	/** Calendars in the user's calendar home, own and shared, that can hold events; with comp 'VTODO' the task lists instead. */
	function listCalendars(comp) {
		comp = typeof comp === 'string' && comp ? comp : 'VEVENT';
		var body = '<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/" xmlns:o="http://owncloud.org/ns">'
			+ '<d:prop><d:displayname/><d:resourcetype/><a:calendar-color/><c:supported-calendar-component-set/><d:current-user-privilege-set/><o:owner-principal/></d:prop></d:propfind>';
		return req('PROPFIND', home(), { headers: { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' }, body: body }).then(function (res) {
			if (res.status !== 207) { throw fail('Calendar list', res); }
			var out = [];
			responses(res.text).forEach(function (r) {
				var rt = first(r, NS.d, 'resourcetype');
				if (!rt || !first(rt, NS.c, 'calendar')) { return; }
				var comps = Array.prototype.map.call(r.getElementsByTagNameNS(NS.c, 'comp'), function (c) { return c.getAttribute('name'); });
				if (comps.length ? comps.indexOf(comp) < 0 : comp !== 'VEVENT') { return; }
				var href = textOf(r, NS.d, 'href'), parts = href.replace(/\/+$/, '').split('/'), uri = decodeURIComponent(parts[parts.length - 1]);
				var privs = [], ps = first(r, NS.d, 'current-user-privilege-set');
				if (ps) { Array.prototype.forEach.call(ps.getElementsByTagNameNS(NS.d, 'privilege'), function (p) { if (p.firstElementChild) { privs.push(p.firstElementChild.localName); } }); }
				var ownerPrincipal = textOf(r, NS.o, 'owner-principal').replace(/\/+$/, ''), owner = ownerPrincipal ? decodeURIComponent(ownerPrincipal.split('/').pop()) : uid;
				var m = /^(.*)_shared_by_(.+)$/.exec(uri), origUri = uri;
				if (owner !== uid && m) { origUri = m[1]; }
				out.push({ href: href.replace(/\/*$/, '/'), uri: uri, displayname: textOf(r, NS.d, 'displayname') || uri, color: textOf(r, NS.a, 'calendar-color').substr(0, 7),
					writable: privs.indexOf('write') >= 0 || privs.indexOf('write-content') >= 0, owner: owner, shared: owner !== uid, key: owner + '/' + origUri });
			});
			out.sort(function (a, b) { return a.displayname.localeCompare(b.displayname); });
			return out;
		});
	}
	function makeCalendar(uri, name, color, comp) {
		var body = '<c:mkcalendar xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:d="DAV:" xmlns:a="http://apple.com/ns/ical/"><d:set><d:prop>'
			+ '<d:displayname>' + xmlEsc(name) + '</d:displayname><a:calendar-color>' + xmlEsc(color) + '</a:calendar-color>'
			+ '<c:supported-calendar-component-set><c:comp name="' + (comp === 'VTODO' ? 'VTODO' : 'VEVENT') + '"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>';
		return req('MKCALENDAR', home() + encodeURIComponent(uri) + '/', { headers: { 'Content-Type': 'application/xml; charset=utf-8' }, body: body }).then(function (res) {
			if (res.status !== 201) { throw fail('Create calendar', res); }
			return true;
		});
	}
	/** Events of one calendar overlapping [start, end) as [{ href, etag, ics }]. With expand, the server resolves repeating entries into single ones in UTC. */
	function query(calHref, start, end, expand) {
		var s = VP.core.utcStamp(start), e = VP.core.utcStamp(end);
		var data = expand ? '<c:calendar-data><c:expand start="' + s + '" end="' + e + '"/></c:calendar-data>' : '<c:calendar-data/>';
		var body = '<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/>' + data + '</d:prop>'
			+ '<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="' + s + '" end="' + e + '"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>';
		return req('REPORT', calHref, { headers: { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' }, body: body }).then(function (res) {
			if (res.status !== 207) { throw fail('Read calendar', res); }
			return responses(res.text).map(function (r) {
				return { href: textOf(r, NS.d, 'href'), etag: textOf(r, NS.d, 'getetag'), ics: textOf(r, NS.c, 'calendar-data') };
			}).filter(function (x) { return x.ics; });
		});
	}
	/** All tasks (VTODO) of one task list as [{ href, etag, ics }]. */
	function queryTodos(listHref) {
		var body = '<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop>'
			+ '<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VTODO"/></c:comp-filter></c:filter></c:calendar-query>';
		return req('REPORT', listHref, { headers: { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' }, body: body }).then(function (res) {
			if (res.status !== 207) { throw fail('Read task list', res); }
			return responses(res.text).map(function (r) {
				return { href: textOf(r, NS.d, 'href'), etag: textOf(r, NS.d, 'getetag'), ics: textOf(r, NS.c, 'calendar-data') };
			}).filter(function (x) { return x.ics; });
		});
	}
	function createEvent(calHref, eventUid, ics) {
		return req('PUT', calHref + encodeURIComponent(eventUid) + '.ics', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'If-None-Match': '*' }, body: ics }).then(function (res) {
			if (res.status !== 201 && res.status !== 204) { throw fail('Create entry', res); }
			return true;
		});
	}
	function updateEvent(href, etag, ics) {
		var h = { 'Content-Type': 'text/calendar; charset=utf-8' }; if (etag) { h['If-Match'] = etag; }
		return req('PUT', href, { headers: h, body: ics }).then(function (res) {
			if (res.status !== 204 && res.status !== 201) { throw fail('Change entry', res); }
			return true;
		});
	}
	function deleteEvent(href, etag) {
		var h = {}; if (etag) { h['If-Match'] = etag; }
		return req('DELETE', href, { headers: h }).then(function (res) {
			if (res.status === 204 || res.status === 200 || res.status === 404) { return true; }
			// With If-Match the server answers 412 both when the entry was changed and when it is gone already.
			// Gone is what a delete wants, so look which of the two it is.
			if (res.status === 412) { return req('GET', href).then(function (now) { if (now.status === 404) { return true; } throw fail('Delete entry', res); }); }
			throw fail('Delete entry', res);
		});
	}
	/** Run async jobs with limited parallelism; onProgress(done, total). */
	function pool(jobs, limit, onProgress) {
		var i = 0, done = 0, errors = [];
		function next() {
			if (i >= jobs.length) { return Promise.resolve(); }
			var job = jobs[i++];
			return job().catch(function (e) { errors.push(e); }).then(function () { done++; if (onProgress) { onProgress(done, jobs.length); } return next(); });
		}
		var workers = []; for (var w = 0; w < Math.min(limit, jobs.length); w++) { workers.push(next()); }
		return Promise.all(workers).then(function () { return errors; });
	}

	VP.dav = { init: function (u) { uid = u; }, listCalendars: listCalendars, makeCalendar: makeCalendar, query: query, queryTodos: queryTodos,
		createEvent: createEvent, updateEvent: updateEvent, deleteEvent: deleteEvent, pool: pool };
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * VisitPlan user interface (no build step, no dependencies).
 */
(function (root) {
	'use strict';
	var VP = root.VisitPlan, C = VP.core, D = VP.dav, APP = 'visitplan';

	// ---------- helpers ----------
	function tr(s, vars) {
		if (typeof root.t === 'function') { try { return root.t(APP, s, vars, undefined, { escape: false }); } catch (e) { /* fall through */ } }
		return s.replace(/\{(\w+)\}/g, function (m, k) { return vars && k in vars ? vars[k] : m; });
	}
	function el(tag, attrs, kids) {
		var e = document.createElement(tag), k;
		for (k in (attrs || {})) {
			var v = attrs[k];
			if (k === 'class') { e.className = v; } else if (k === 'style') { e.style.cssText = v; } else if (k === 'value') { e.value = v == null ? '' : v; } else if (k === 'checked' || k === 'disabled' || k === 'selected') { e[k] = !!v; } else if (k.indexOf('on') === 0) { e.addEventListener(k.substr(2), v); } else if (v !== false && v != null) { e.setAttribute(k, v === true ? '' : v); }
		}
		(function add(c) { if (c == null || c === false) { return; } if (Array.isArray(c)) { c.forEach(add); } else { e.appendChild(c.nodeType ? c : document.createTextNode(String(c))); } })(kids);
		return e;
	}
	function rnd(n) { var a = new Uint8Array(n); root.crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
	function lang() { return (document.documentElement.lang || 'de').replace('_', '-'); }
	function fmtDate(s) { var p = C.parseYmd(s); try { return new Intl.DateTimeFormat(lang(), { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(p.y, p.m - 1, p.d))); } catch (e) { return s; } }
	function weekdayName(n, style) { try { return new Intl.DateTimeFormat(lang(), { weekday: style || 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, n))); } catch (e) { return String(n); } }
	function nowMs() { return Date.now(); }
	function today() { var d = new Date(nowMs()); return C.ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
	/** Only entries that lie in the future may be removed or replaced: slots that have not started yet, day entries from today on. */
	function removable(e) { return e.kind === 'slot' ? e.start.getTime() > nowMs() : (e.endDate || e.date) >= today(); }
	function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').substr(0, 24) || 'kalender'; }
	function field(label, input, cls) { return el('label', { class: 'vp-field ' + (cls || '') }, [el('span', { class: 'vp-label' }, label), input]); }
	function select(options, value, onchange, attrs) {
		var s = el('select', Object.assign({ onchange: function () { onchange(s.value); } }, attrs || {}), options.map(function (o) { return el('option', { value: o[0] }, o[1]); }));
		s.value = value == null ? '' : value; return s;
	}
	function input(type, value, onchange, attrs) {
		var i = el('input', Object.assign({ type: type, value: value, onchange: function () { onchange(type === 'checkbox' ? i.checked : i.value); } }, attrs || {}));
		if (type === 'checkbox') { i.checked = !!value; } return i;
	}
	function button(label, onclick, cls, attrs) { return el('button', Object.assign({ type: 'button', class: 'vp-btn ' + (cls || ''), onclick: onclick }, attrs || {}), label); }
	function badge(code, hex) { return el('span', { class: 'vp-badge', style: 'background:' + (C.isHex(hex) ? hex : '#D9DEE4') + ';color:' + C.textColorFor(hex) }, code || '?'); }

	// ---------- state ----------
	var S = { cfg: null, rev: 0, uid: '', tab: 'plan', cals: [], lists: [], wl: { practId: '', rows: null, form: null, showDone: false }, msg: null, progress: '', colorRow: null, setYear: new Date().getFullYear(),
		plan: { practId: '', patternId: '', from: '', to: '', replace: true, skipConflicts: true, drawType: '', week: 1, preview: null, selBlock: null, also: {}, view: 'pattern', weekStart: '', weekRows: null, weekKey: '', weekLoading: null, futureFrom: '', pend: {}, pendNew: [], tool: 'move', readTried: {}, reading: '' }, log: null,
		red: { practIds: {}, weekdays: {}, from: '', to: '', every: 4, typeCode: '', label: '', check: null },
		slots: { practId: '', from: today(), to: C.addDays(today(), 6), type: '', state: '', weekday: '', rows: null, bulkType: '' },
		vac: { practId: '', from: '', to: '', label: '', allDay: true, fromTime: '12:00', toTime: '18:00', check: null }, modal: null,
		imp: { practId: '', calKey: '', from: '', to: '', check: null, choice: {}, bulkAs: {} } };
	var rootEl;

	function defaultCfg() {
		var tz = 'Europe/Berlin'; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch (e) { /* keep default */ }
		return { settings: { country: 'DE', region: 'NW', tz: tz, cancelPrefix: 'ABSAGEN', serverSync: true, offPrefix: C.DISPLAY.offPrefix, donePrefix: C.DISPLAY.donePrefix, offColor: C.DISPLAY.offColor, cancelColor: C.DISPLAY.cancelColor, doneColor: C.DISPLAY.doneColor, holidayOverrides: {}, closedDays: [] },
			types: [{ id: rnd(4), code: 'KG', name: 'Krankengymnastik', color: '#98FB98', duration: 20, paid: true },
				{ id: rnd(4), code: 'MT', name: 'Manuelle Therapie', color: '#FFDAB9', duration: 30, paid: true },
				{ id: rnd(4), code: 'EB', name: 'Erstberatung', color: '#87CEFA', duration: 60, paid: false }],
			practitioners: [], patterns: [], vacations: [], reductions: [] };
	}
	function normalize(c) {
		var d = defaultCfg(); c = c && typeof c === 'object' ? c : d;
		c.settings = Object.assign(d.settings, c.settings || {});
		if (!c.settings.holidayOverrides || Array.isArray(c.settings.holidayOverrides)) { c.settings.holidayOverrides = {}; }
		if (!Array.isArray(c.importRules)) { c.importRules = []; }
		['types', 'practitioners', 'patterns', 'vacations', 'reductions'].forEach(function (k) { if (!Array.isArray(c[k])) { c[k] = k === 'types' ? d.types : []; } });
		if (!Array.isArray(c.settings.closedDays)) { c.settings.closedDays = []; }
		c.practitioners.forEach(function (p) { if (!p.calendars || Array.isArray(p.calendars)) { p.calendars = {}; } if (!p.colors || Array.isArray(p.colors)) { p.colors = {}; } if (!p.durations || Array.isArray(p.durations)) { p.durations = {}; } if (p.types != null && !Array.isArray(p.types)) { delete p.types; } else if (p.types) { p.types = p.types.filter(function (x) { return typeof x === 'string'; }); } if (!p.calMode) { p.calMode = 'auto'; } if (!p.waitlists || Array.isArray(p.waitlists)) { p.waitlists = {}; } });
		c.patterns.forEach(function (p) { if (!Array.isArray(p.blocks)) { p.blocks = []; } });
		if (!c.waitlists || Array.isArray(c.waitlists)) { c.waitlists = {}; }
		if (typeof c.waitlist !== 'string') { c.waitlist = ''; }
		if (!Array.isArray(c.chains)) { c.chains = []; } c.chains.forEach(function (k) { if (!Array.isArray(k.steps)) { k.steps = []; } });
		if (!Array.isArray(c.delays)) { c.delays = []; }
		if (c.settings && !(c.settings.delayNoticeFrom >= 0)) { c.settings.delayNoticeFrom = 15; }
		return c;
	}
	function api(method, body) {
		var OC = root.OC || {}, url = (typeof OC.generateUrl === 'function' ? OC.generateUrl('/apps/visitplan/api/config') : '/index.php/apps/visitplan/api/config');
		return fetch(url, { method: method, credentials: 'same-origin', headers: { requesttoken: OC.requestToken || '', 'Content-Type': 'application/json', Accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined })
			.then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, json: j }; }); });
	}
	function loadCfg() {
		return api('GET').then(function (r) {
			if (r.status !== 200) { throw new Error(tr('The planning data could not be loaded.') + ' (HTTP ' + r.status + ')'); }
			var data = null; try { data = r.json.payload ? JSON.parse(r.json.payload) : null; } catch (e) { data = null; }
			S.cfg = normalize(data); S.rev = r.json.rev || 0; S.uid = r.json.uid || ''; applyOptions();
		});
	}
	function save(quiet) {
		return api('PUT', { rev: S.rev, payload: JSON.stringify(S.cfg) }).then(function (r) {
			if (r.status === 200) { S.rev = r.json.rev; if (!quiet) { note(tr('Saved.'), 'ok'); } return true; }
			if (r.status === 409) { throw new Error(tr('Someone else saved changes in the meantime. Reload the page and repeat your change.')); }
			throw new Error(tr('Saving failed.') + ' (HTTP ' + r.status + ')');
		});
	}
	/** Message above the tabs. `act` ({ label, run }) adds one button to it, e.g. "Undo"; such a message goes away after 30 seconds. */
	function note(text, kind, act) {
		var m = S.msg = text ? { text: text, kind: kind || 'info', act: act || null } : null;
		if (m && act) { var t = setTimeout(function () { if (S.msg === m) { note(''); } }, 30000); if (t && t.unref) { t.unref(); } }
		var n = document.getElementById('vp-note'); if (!n) { return; }
		n.className = 'vp-note' + (S.msg ? ' vp-note-' + S.msg.kind : ' vp-hidden'); n.textContent = '';
		noteKids().forEach(function (k) { n.appendChild(k.nodeType ? k : document.createTextNode(k)); });
	}
	function noteKids() {
		if (!S.msg) { return []; }
		var a = S.msg.act;
		return a ? [S.msg.text + ' ', button(a.label, function () { note(''); a.run(); }, 'vp-note-act')] : [S.msg.text];
	}
	/** Progress panel: a label alone while reading, a bar with count and per cent while writing. */
	function progress(text, done, total) {
		S.progress = text ? { text: text, done: done || 0, total: total || 0 } : null;
		var n = document.getElementById('vp-progress'); if (!n) { return; }
		n.className = 'vp-progress' + (S.progress ? '' : ' vp-hidden'); n.textContent = ''; progressKids().forEach(function (k) { n.appendChild(k); });
	}
	function progressKids() {
		var p = S.progress; if (!p) { return []; }
		var pct = p.total ? Math.round(p.done / p.total * 100) : null;
		return [el('div', { class: 'vp-progress-text' }, p.text + (p.total ? ' ' + p.done + ' / ' + p.total + ' (' + pct + ' %)' : '')),
			el('div', { class: 'vp-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': pct == null ? null : String(pct), 'aria-label': p.text },
				el('div', { class: 'vp-bar-fill' + (pct == null ? ' vp-bar-busy' : ''), style: 'width:' + (pct == null ? 100 : pct) + '%' }))];
	}
	function guard(promise) { return Promise.resolve(promise).catch(function (e) { progress(''); note(e && e.message ? e.message : String(e), 'error'); }); }
	function tz() { return S.cfg.settings.tz || 'Europe/Berlin'; }
	/** Hand the settings that shape a calendar entry to the core. */
	/** Absolute address of VisitPlan, for the link in every slot; empty outside Nextcloud. */
	function appUrl() { var OC = root.OC || {}, origin = root.location && root.location.origin; return origin && typeof OC.generateUrl === 'function' ? origin + OC.generateUrl('/apps/visitplan/') : ''; }
	function applyOptions() { if (S.cfg) { var s = S.cfg.settings; C.setOptions({ zone: tz(), appUrl: appUrl(), noteInTitle: !!s.noteInTitle, offPrefix: s.offPrefix, donePrefix: s.donePrefix, offColor: s.offColor, cancelColor: s.cancelColor, doneColor: s.doneColor }); } }
	function pract(id) { return C.byId(S.cfg.practitioners, id); }
	/** Colour of a type for a practitioner: the practitioner's own colour takes precedence over the colour of the type. */
	function durOf(t, practId) { return C.durationFor(S.cfg, t, practId); }
	/** How many slots a pattern block gives for a practitioner, and the minutes at its end that no slot fills. */
	function blockFit(b, practId) {
		var t = C.byId(S.cfg.types, b.typeId), dur = t ? durOf(t, practId) : 0, len = b.start && b.end ? C.toMin(b.end) - C.toMin(b.start) : 0;
		if (!(dur > 0) || len <= 0) { return { n: 0, rest: 0, dur: dur }; }
		return { n: Math.floor(len / dur), rest: len % dur, dur: dur };
	}
	function typeColor(t, practId) { var p = pract(practId), c = p && p.colors ? p.colors[t.id] : ''; return C.isHex(c) ? c : t.color; }
	/** The appointment types a practitioner offers, in the order of the type list. No list yet (versions before 0.5.33) means all of them. */
	function typesOf(p) { return !p || !Array.isArray(p.types) ? S.cfg.types : S.cfg.types.filter(function (t) { return p.types.indexOf(t.id) >= 0; }); }
	function offers(p, typeId) { return !p || !Array.isArray(p.types) || p.types.indexOf(typeId) >= 0; }
	/** Switch a type on or off for a practitioner; the first change turns "all" into an explicit list. */
	function toggleType(p, typeId) {
		if (!Array.isArray(p.types)) { p.types = S.cfg.types.map(function (t) { return t.id; }); }
		var i = p.types.indexOf(typeId); if (i >= 0) { p.types.splice(i, 1); } else { p.types.push(typeId); }
	}
	/** Remove a practitioner from the planning (on saving); their calendars stay, people waiting for them go to any practitioner at once. */
	function removePract(p) {
		return loadWaiters().catch(function () { return []; }).then(function (rows) {
			var mine = rows.filter(function (w) { return w.practId === p.id && (w.status === 'wait' || w.status === 'offered'); });
			if (!root.confirm(tr('Remove {name}? Calendars and slots stay untouched.', { name: p.name }) + (mine.length ? ' ' + tr('{n} people waiting for {name} go to "Any practitioner".', { n: mine.length, name: p.name }) : ''))) { return; }
			var i = S.cfg.practitioners.indexOf(p); if (i >= 0) { S.cfg.practitioners.splice(i, 1); }
			S.cfg.patterns = S.cfg.patterns.filter(function (x) { return x.practitionerId !== p.id; });
			return runJobs(mine.map(function (w) { return function () { return putWaiter(w, { practId: '' }); }; }), tr('Moving the waiting list'))
				.then(function () { render(); if (mine.length) { note(tr('{n} people waiting for {name} now take any practitioner. Save to remove {name}.', { n: mine.length, name: p.name }), 'ok'); } });
		});
	}
	/** After switching a type off: people waiting for it at this practitioner no longer fit; say how many. */
	function warnStranded(p, t) {
		return loadWaiters().then(function (rows) {
			var n = rows.filter(function (w) { return w.practId === p.id && w.typeCode === t.code && w.status === 'wait'; }).length;
			if (n) { note(tr('{n} people wait for {code} at {name}. After saving they no longer fit; the waiting list marks them so you can choose another practitioner.', { n: n, code: t.code, name: p.name }), 'warn'); }
		});
	}
	/** Type choices for a select: the practitioner's types, plus the current one when it is not among them, so that nothing changes by itself. */
	function typeChoices(p, cur, label) {
		var list = typesOf(p).slice(), t = C.byId(S.cfg.types, cur);
		if (t && list.indexOf(t) < 0) { list.push(t); }
		return list.map(function (x) { return [x.id, label(x)]; });
	}
	/** The type of a code; a code written in other case (an entry made before its code was changed to lower case) finds it too. */
	function typeByCode(code) {
		var i, low = String(code || '').toLowerCase();
		for (i = 0; i < S.cfg.types.length; i++) { if (S.cfg.types[i].code === code) { return S.cfg.types[i]; } }
		for (i = 0; i < S.cfg.types.length; i++) { if (S.cfg.types[i].code.toLowerCase() === low) { return S.cfg.types[i]; } }
		return null;
	}

	// ---------- calendars ----------
	function calByKey(key) { for (var i = 0; i < S.cals.length; i++) { if (S.cals[i].key === key) { return S.cals[i]; } } return null; }
	function calKey(p, year) { return p.calMode === 'fixed' ? (p.fixedCal || '') : ((p.calendars || {})[year] || ''); }
	/** Calendar of a practitioner for one year; created on demand in automatic mode. */
	/** A calendar or list key ("owner/uri") of the signed-in user: Nextcloud always shows a user their own calendars, so if it is missing, it was deleted. */
	function ownKey(key) { return !!key && !!S.uid && key.split('/')[0] === S.uid; }
	function ensureCal(p, year, create) {
		// before writing, read the calendars again: one may have been deleted since the page was opened
		var fresh = create ? D.listCalendars().then(function (l) { S.cals = l; }, function () {}) : Promise.resolve();
		return fresh.then(function () { return ensureCalNow(p, year, create); });
	}
	function ensureCalNow(p, year, create) {
		var key = calKey(p, year), cal = key ? calByKey(key) : null;
		if (cal) {
			if (!cal.writable) { return Promise.reject(new Error(tr('The calendar "{name}" is read-only for you.', { name: cal.displayname }))); }
			return Promise.resolve(cal);
		}
		if (p.calMode === 'fixed' && !key) { return Promise.reject(new Error(tr('No calendar is selected for {name}.', { name: p.name }))); }
		if (key && p.calMode !== 'fixed' && ownKey(key)) {
			// the user's own calendar of the year is gone: deleted on purpose; there are no slots to show, and rolling out makes a new one
			if (!create) { return Promise.resolve(null); }
			delete p.calendars[year]; key = '';
		}
		if (key) { return Promise.reject(new Error(tr('The calendar of {name} for {year} is not available to you. Ask its owner to share it with you.', { name: p.name, year: year }))); }
		if (!create) { return Promise.resolve(null); }
		var uri = 'visitplan-' + slug(p.name) + '-' + year + '-' + rnd(2);
		return D.makeCalendar(uri, tr('Office hours') + ' ' + p.name + ' ' + year, '#BCD6F5').then(D.listCalendars).then(function (list) {
			S.cals = list; var made = calByKey(S.uid + '/' + uri);
			if (!made) { throw new Error(tr('The new calendar could not be found after creating it.')); }
			p.calendars[year] = made.key; return save(true).then(ensureWaitList).then(function () { return made; });
		});
	}
	/** All VisitPlan entries of a practitioner between two local dates (inclusive). */
	function loadEvents(p, from, to, create) {
		var y1 = C.parseYmd(from).y, y2 = C.parseYmd(to).y, out = [], seen = {}, chain = Promise.resolve();
		function year(y) {
			return ensureCal(p, y, create).then(function (cal) {
				if (!cal) { return; }
				var a = from > y + '-01-01' ? from : y + '-01-01', b = to < y + '-12-31' ? to : y + '-12-31';
				return D.query(cal.href, C.zonedToUtc(a, 0, tz()), C.zonedToUtc(C.addDays(b, 1), 0, tz())).then(function (res) {
					res.forEach(function (r) {
						if (seen[r.href]) { return; } seen[r.href] = 1;
						var v = C.parseIcs(r.ics)[0], o = v ? C.eventToObj(v, tz(), S.cfg.settings.cancelPrefix) : null;
						if (o) { o.href = r.href; o.etag = r.etag; o.cal = cal; out.push(o); }
					});
				});
			});
		}
		for (var y = y1; y <= y2; y++) { chain = chain.then(year.bind(null, y)); }
		return chain.then(function () { return out; });
	}
	function mySlots(events, p) { return events.filter(function (e) { return e.kind === 'slot' && e.practId === p.id; }).sort(function (a, b) { return a.start - b.start; }); }
	/** Start and end of a slot for local times on a day, in the form putSlot takes. */
	function timesFor(date, a, b) { return { start: C.zonedToUtc(date, a, tz()), end: C.zonedToUtc(date, b, tz()), startMin: a, endMin: b }; }
	function putSlot(row, changes) { var o = Object.assign({}, row, changes); if (o.state === 'free' || o.state === 'booked') { o.reason = ''; o.offRef = ''; } if (o.state === 'free' && row.state === 'booked') { o.freed = C.utcStamp(new Date(nowMs())); } return D.updateEvent(row.href, row.etag, C.buildIcs(o, S.cfg.settings.cancelPrefix)); }
	function runJobs(jobs, label) {
		// one bulk change at a time: a second click while the first is still writing would work on entries that are changing
		if (S.running) { return Promise.reject(new Error(tr('Please wait. The calendar is still being changed.'))); }
		S.running = true; progress(label, 0, jobs.length);
		return D.pool(jobs, 4, function (done, total) { progress(label, done, total); }).then(function (errors) {
			S.running = false; progress('');
			if (!errors.length) { return; }
			// 412: the entry is not the one that was read any more
			var stale = errors.filter(function (e) { return e && e.status === 412; }).length;
			if (stale === errors.length) { throw new Error(tr('{n} of {total} entries were changed by someone else since they were read and were left as they are. Load the page again and repeat the step.', { n: stale, total: jobs.length })); }
			throw new Error(tr('{n} of {total} calendar changes failed. First error: {msg}', { n: errors.length, total: jobs.length, msg: errors[0].message }));
		}, function (e) { S.running = false; progress(''); throw e; });
	}
	/** Busy times of entries in the practitioner's calendars that VisitPlan did not create. */
	function loadBusy(p, from, to) {
		var y1 = C.parseYmd(from).y, y2 = C.parseYmd(to).y, out = [], seen = {}, chain = Promise.resolve();
		function year(y) {
			return ensureCal(p, y, false).then(function (cal) {
				if (!cal || seen[cal.href + y]) { return; } seen[cal.href + y] = 1;
				var a = from > y + '-01-01' ? from : y + '-01-01', b = to < y + '-12-31' ? to : y + '-12-31';
				return D.query(cal.href, C.zonedToUtc(a, 0, tz()), C.zonedToUtc(C.addDays(b, 1), 0, tz()), true).then(function (res) {
					res.forEach(function (r) { C.foreignBusy(C.parseIcs(r.ics), tz()).forEach(function (b) { out.push(b); }); });
				});
			});
		}
		for (var y = y1; y <= y2; y++) { chain = chain.then(year.bind(null, y)); }
		return chain.then(function () { return out; });
	}
	/** Calendars for the years of the given dates, created where needed: { year: calendar }. */
	function calsFor(p, dates) {
		var years = {}, cals = {}, chain = Promise.resolve();
		dates.forEach(function (d) { years[C.parseYmd(d).y] = 1; });
		Object.keys(years).forEach(function (y) { chain = chain.then(function () { return ensureCal(p, +y, true).then(function (c) { cals[y] = c; }); }); });
		return chain.then(function () { return cals; });
	}
	/** Short record of a slot, enough to create it again as a free slot. */
	function compact(r) { return { d: r.date, s: r.startMin, e: r.endMin, c: r.typeCode, h: r.colorHex, f: r.paid ? 1 : 0 }; }
	function createJob(p, cals, c, batch) {
		return function () {
			var uid = 'vp-' + rnd(10), ev = { uid: uid, kind: 'slot', state: c.st || 'free', reason: c.rs || '', offRef: c.or || '', typeCode: c.c, paid: !!c.f, colorHex: c.h, practId: p.id, batch: batch,
				start: C.zonedToUtc(c.d, c.s, tz()), end: C.zonedToUtc(c.d, c.e, tz()) };
			return D.createEvent(cals[C.parseYmd(c.d).y].href, uid, C.buildIcs(ev, S.cfg.settings.cancelPrefix));
		};
	}
	function overlaps(slot, ev) { return ev.date === slot.date && ev.startMin < slot.endMin && ev.endMin > slot.startMin; }

	// ---------- change log ----------
	function logApi(method, path, body) {
		var OC = root.OC || {}, base = '/apps/visitplan/api/log' + (path || ''), url = typeof OC.generateUrl === 'function' ? OC.generateUrl(base) : '/index.php' + base;
		return fetch(url, { method: method, credentials: 'same-origin', headers: { requesttoken: OC.requestToken || '', 'Content-Type': 'application/json', Accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined })
			.then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, json: j }; }); });
	}
	/** Record an action. A failing log never blocks the action itself. */
	function logAdd(action, info, undo) {
		return logApi('POST', '', { entry: JSON.stringify({ action: action, info: info || {}, undo: undo || null }) }).then(function () { S.log = null; }, function () { /* ignore */ });
	}
	function slotInfo(r) { var p = pract(r.practId); return { code: r.typeCode, date: fmtDate(r.date), time: C.fromMin(r.startMin), name: p ? p.name : '' }; }
	function logText(e) {
		var i = e.info || {};
		switch (e.action) {
		case 'rollout': return tr('Rolled out "{pattern}" for {name}, {from} to {to}: {n} slots created, {r} replaced', i);
		case 'autoRoll': return tr('Continued "{pattern}" for {name} automatically until {to}: {n} slots created', i);
		case 'bulkChange': return tr('Changed {n} free slots of {name} to {code}', i);
		case 'bulkRestore': return tr('Made {n} dropped slots of {name} free again', i);
		case 'purgeDropped': return tr('Removed {n} dropped slots of {name} from the calendar', i);
		case 'purgeCancelled': return tr('Removed {n} cancelled slots of {name} from the calendar, {from} to {to}', i);
		case 'bulkDelete': return tr('Deleted {n} free slots of {name}', i);
		case 'vacation': return tr('Vacation for {name}, {from} to {to}: {n} free slots dropped, {m} marked for cancellation', i);
		case 'vacationDelete': return tr('Deleted the vacation for {name}, {from} to {to}', i);
		case 'book': return tr('Booked {code} on {date} at {time} ({name})', i);
		case 'editBooking': return tr('Changed the booking of {code} on {date} at {time} ({name})', i);
		case 'release': return tr('Released {code} on {date} at {time} ({name})', i);
		case 'import': return tr('Imported {n} entries from the calendar \u201C{cal}\u201D for {name}, {from} to {to}', i);
		case 'recolor': return tr('Gave {n} slots of {code} a new colour', i);
		case 'weekEdit': return tr('Rolled out {n} changes in the week {from} to {to} (slots moved or given another type)', i);
		case 'restoreSlot': return tr('Made {code} on {date} at {time} free again', i);
		case 'cancelDone': return tr('Cancellation of {code} on {date} at {time} done ({name})', i);
		case 'markCancel': return tr('Marked {code} on {date} at {time} for cancellation ({name})', i);
		case 'unmarkCancel': return tr('Removed the cancellation mark from {code} on {date} at {time} ({name})', i);
		case 'deleteSlot': return tr('Deleted the free slot {code} on {date} at {time} ({name})', i);
		case 'applyFuture': return tr('Applied "{pattern}" to the future for {name}, {from} to {to}: {n} slots created, {r} replaced', i);
		case 'editSlot': return tr('Changed the slot {code} on {date} at {time} ({name})', i);
		case 'addSlots': return tr('Added {n} slots for {name} on {date}', i);
		case 'reduction': return tr('Reduced staffing, {from} to {to}. {text}. {n} free slots dropped, {m} marked for cancellation', i);
		case 'reductionDelete': return tr('Deleted the rule for reduced staffing, {from} to {to}. {text}', i);
		case 'undo': return tr('Undone: {text}', i);
		case 'waitAdd': return tr('Added someone to the waiting list of {name} for {code}', i);
		case 'waitRemove': return tr('Took someone off the waiting list of {name} for {code}', i);
		case 'waitMove': return tr('Moved someone waiting for {code} from {from} to {name}', i);
		case 'waitMerge': return tr('Merged {n} entries of earlier waiting lists into the one waiting list', i);
		case 'followUp': return tr('Booked a follow-up {code} on {date} at {time} ({name})', i);
		case 'overbook': return tr('Overbooked {code} on {date} at {time} ({name})', i);
		case 'chainBook': return tr('Booked {n} appointments of the chain "{chain}" from {date} ({name})', i);
		case 'delay': return i.n ? tr('Delay of {n} minutes for {name}', i) : tr('Delay for {name} lifted', i);
		case 'waitExpire': return tr('Closed {n} entries of the waiting list whose latest date had passed', i);
		case 'waitFromCancel': return tr('Put {n} patients whose appointment the practice cancels on the waiting list', i);
		case 'offer': return tr('Held {code} on {date} at {time} for someone on the waiting list ({name})', i);
		case 'waitBook': return tr('Booked {code} on {date} at {time} for someone on the waiting list ({name})', i);
		case 'offerAccepted': return tr('Offer of {code} on {date} at {time} accepted ({name})', i);
		case 'offerDeclined': return tr('Offer of {code} on {date} at {time} declined, slot free again ({name})', i);
		default: return e.action;
		}
	}
	function loadLog() { return logApi('GET').then(function (r) { if (r.status !== 200) { throw new Error(tr('The log could not be loaded.') + ' (HTTP ' + r.status + ')'); } S.log = r.json.entries || []; }); }
	/** Take back one logged action as far as the calendar still allows it. */
	function undoEntry(entry) {
		var u = entry.undo, ids = u.practIds || [u.practId], chain = Promise.resolve(), stats = { removed: 0, restored: 0, kept: 0 }, batch = rnd(6);
		ids.forEach(function (pid) {
			var p = pract(pid); if (!p) { return; }
			chain = chain.then(function () { return loadEvents(p, u.from, u.to, false); }).then(function (events) {
				var del = [], upd = [], remaining = [];
				events.forEach(function (e) {
					var mine = u.batch && e.batch === u.batch;
					if (mine && removable(e) && (e.kind !== 'slot' ? ((e.kind !== 'vacation' && e.kind !== 'reduction') || e.practId === p.id) : (e.practId === p.id && (e.state === 'free' || u.imported || (u.created || []).indexOf(e.uid) >= 0)))) { del.push(e); return; }
					if (mine && e.kind === 'slot' && e.practId === p.id) { stats.kept++; }
					if (e.kind === 'slot' && e.practId === p.id) { remaining.push(e); }
				});
				(u.items || []).forEach(function (it) {
					var e = remaining.filter(function (x) { return x.uid === it.u; })[0]; if (!e || (e.state !== 'free' && !u.anyState)) { return; }
					var ch = { typeCode: it.c, colorHex: it.h, paid: !!it.f };
					// a slot that was moved goes back to its time, unless another slot sits there by now
					if (it.s !== undefined && (it.s !== e.startMin || it.e !== e.endMin) && !remaining.some(function (x) { return x !== e && overlaps({ date: e.date, startMin: it.s, endMin: it.e }, x); })) { Object.assign(ch, timesFor(e.date, it.s, it.e)); }
					upd.push(function () { return putSlot(e, ch); });
				});
				(u.marked || []).forEach(function (uid) { var e = remaining.filter(function (x) { return x.uid === uid; })[0]; if (e && e.state === 'cancel') { upd.push(function () { return putSlot(e, { state: 'booked' }); }); } });
				(u.unchain || []).forEach(function (uid) { var e = remaining.filter(function (x) { return x.uid === uid; })[0]; if (e && e.chain) { upd.push(function () { return putSlot(e, { chain: '', step: 0 }); }); } });
				// free slots an import filled are free again
				(u.filled || []).forEach(function (uid) { var e = remaining.filter(function (x) { return x.uid === uid; })[0]; if (e && e.state === 'booked') { upd.push(function () { return putSlot(e, FREE); }); } });
				// slots that were made free again in bulk go back to dropped, with the reason they had
				(u.reoff || []).forEach(function (it) { var e = remaining.filter(function (x) { return x.uid === it.u; })[0]; if (e && e.state === 'free') { upd.push(function () { return putSlot(e, { state: 'off', reason: it.rs || '', offRef: it.or || '' }); }); } });
				(u.offed || []).forEach(function (uid) { var e = remaining.filter(function (x) { return x.uid === uid; })[0]; if (e && e.state === 'off') { stats.restored++; upd.push(function () { return putSlot(e, { state: 'free' }); }); } });
				var back = (u.removed || []).filter(function (c) { return (!c.p || c.p === p.id) && !remaining.some(function (e) { return overlaps({ date: c.d, startMin: c.s, endMin: c.e }, e); }); });
				stats.removed += del.length; stats.restored += back.length;
				return calsFor(p, back.map(function (c) { return c.d; })).then(function (cals) {
					var jobs = del.map(function (e) { return function () { return D.deleteEvent(e.href, e.etag); }; }).concat(upd).concat(back.map(function (c) { return createJob(p, cals, c, batch); }));
					return jobs.length ? runJobs(jobs, tr('Undoing')) : null;
				});
			});
		});
		return chain.then(function () {
			if (u.vacId) { S.cfg.vacations = S.cfg.vacations.filter(function (v) { return v.id !== u.vacId; }); return save(true); }
			if (u.redId) { S.cfg.reductions = S.cfg.reductions.filter(function (r) { return r.id !== u.redId; }); return save(true); }
		}).then(function () { return logApi('POST', '/' + encodeURIComponent(entry.id) + '/undone'); })
			.then(function () { return logAdd('undo', { text: logText(entry) }); }).then(loadLog).then(function () {
				render(); note(tr('Undone: {a} entries removed, {b} slots restored.', { a: stats.removed, b: stats.restored }) + (stats.kept ? ' ' + tr('{n} slots were booked in the meantime or lie in the past and stay.', { n: stats.kept }) : ''), 'ok');
			});
	}
	function tabLog() {
		if (!S.log) { guard(loadLog().then(render)); return el('div', { class: 'vp-card' }, el('p', { class: 'vp-hint' }, tr('Loading …'))); }
		var fmt; try { fmt = new Intl.DateTimeFormat(lang(), { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { fmt = { format: function (d) { return d.toISOString(); } }; }
		var rows = S.log.map(function (e) {
			return el('tr', {}, [el('td', {}, fmt.format(new Date(e.at * 1000))), el('td', {}, e.user || ''), el('td', {}, logText(e)),
				el('td', { class: 'vp-actions' }, e.undone ? el('span', { class: 'vp-hint' }, tr('undone')) : e.undo ? button(tr('Undo'), function () { if (root.confirm(tr('Undo this action? Slots that were booked in the meantime or lie in the past stay untouched.'))) { guard(undoEntry(e)); } }) : '')]);
		});
		return el('div', { class: 'vp-card' }, [el('p', { class: 'vp-hint' }, tr('The log shows who changed what and when. The latest bulk actions can be undone.')),
			rows.length ? el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('When'), tr('Who'), tr('What'), ''].map(function (h) { return el('th', {}, h); }))), el('tbody', {}, rows)]) : el('p', { class: 'vp-hint' }, tr('Nothing has been logged yet.'))]);
	}

	// ---------- tab: weekly pattern ----------
	function weekName(w) { return tr('Week {letter}', { letter: 'ABCD'.charAt(w - 1) }); }
	function patternsOf(pid) { return S.cfg.patterns.filter(function (x) { return x.practitionerId === pid; }); }
	var GRID = { lo: 6 * 60, hi: 21 * 60, px: 0.7, snap: 15 };
	/** Practitioners shown next to the one being edited. */
	function alsoPracts() { var P = S.plan; return S.cfg.practitioners.filter(function (p) { return p.id !== P.practId && P.also[p.id]; }); }
	/** The pattern being edited plus the first pattern of every practitioner shown alongside: [{ p, pat }]. */
	function planEntries(pat) {
		return [{ p: pract(pat.practitionerId), pat: pat }].concat(alsoPracts().map(function (p) { return { p: p, pat: patternsOf(p.id)[0] }; }).filter(function (e) { return e.pat; }));
	}
	/**
	 * Week view of one or several patterns. With several, every day splits into one column per practitioner,
	 * so that they can be planned side by side. Drag on a column to draw a block with the chosen appointment type.
	 */
	function weekGrid(entries) {
		var P = S.plan, lo = GRID.lo, hi = GRID.hi, px = GRID.px, multi = entries.length > 1, days = [], hours = [], cols = {};
		function weekOf(pat) { return ((P.week - 1) % C.cycleLength(pat)) + 1; }
		function blocksOf(pat) { var w = weekOf(pat); return pat.blocks.filter(function (b) { return (+b.week || 1) === w && b.start && b.end && C.toMin(b.end) > C.toMin(b.start); }); }
		entries.forEach(function (e) { blocksOf(e.pat).forEach(function (b) { lo = Math.min(lo, Math.floor(C.toMin(b.start) / 60) * 60); hi = Math.max(hi, Math.ceil(C.toMin(b.end) / 60) * 60); }); });
		/** Drag a block to move it (also to another day of the same practitioner); drag its lower edge to change its length. */
		function attachMove(blk, b, timeEl, mine) {
			var mv = null;
			blk.addEventListener('pointerdown', function (e) {
				var cls = String((e.target && e.target.className) || '');
				if (e.button || /vp-block-x/.test(cls) || P.tool === 'paint') { return; }
				var s = C.toMin(b.start), en = C.toMin(b.end);
				mv = { y: e.clientY, s: s, e: en, day: +b.weekday, resize: /vp-block-resize/.test(cls), ns: s, ne: en, nd: +b.weekday, moved: false };
				if (blk.setPointerCapture && e.pointerId != null) { try { blk.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } }
				if (e.preventDefault) { e.preventDefault(); }
			});
			blk.addEventListener('pointermove', function (e) {
				if (!mv) { return; }
				var dm = Math.round((e.clientY - mv.y) / px / GRID.snap) * GRID.snap, len = mv.e - mv.s;
				if (mv.resize) { mv.ne = Math.max(mv.s + GRID.snap, Math.min(hi, mv.e + dm)); } else {
					mv.ns = Math.max(lo, Math.min(hi - len, mv.s + dm)); mv.ne = mv.ns + len;
					for (var d = 1; d <= 7; d++) { var r = mine[d].getBoundingClientRect(); if (e.clientX >= r.left && e.clientX < r.right) { if (d !== mv.nd) { mv.nd = d; mine[d].appendChild(blk); } break; } }
				}
				mv.moved = mv.moved || mv.ns !== mv.s || mv.ne !== mv.e || mv.nd !== mv.day;
				blk.style.top = ((mv.ns - lo) * px) + 'px'; blk.style.height = ((mv.ne - mv.ns) * px - 2) + 'px';
				timeEl.textContent = C.fromMin(mv.ns) + '–' + C.fromMin(mv.ne);
			});
			blk.addEventListener('pointerup', function () {
				var m = mv; mv = null; if (!m) { return; }
				if (!m.moved) { P.selBlock = P.selBlock === b.id ? null : b.id; render(); return; }
				b.weekday = m.nd; b.start = C.fromMin(m.ns); b.end = C.fromMin(m.ne); P.preview = null; render();
			});
			blk.addEventListener('pointercancel', function () { if (mv) { mv = null; render(); } });
		}
		for (var h = lo; h <= hi; h += 120) { hours.push(el('span', { style: 'top:' + ((h - lo) * px - 8) + 'px' }, C.fromMin(h))); }
		function dayCol(entry, d, mine) {
			var pattern = entry.pat, col = el('div', { class: 'vp-daycol', style: 'height:' + ((hi - lo) * px) + 'px', 'data-day': String(d), 'data-pract': entry.p.id }), drag = null;
			function minAt(e) { var r = col.getBoundingClientRect(), m = lo + (e.clientY - r.top) / px; m = Math.round(m / GRID.snap) * GRID.snap; return Math.max(lo, Math.min(hi, m)); }
			function paint() { var a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b); drag.ghost.style.cssText = 'top:' + ((a - lo) * px) + 'px;height:' + Math.max(2, (b - a) * px) + 'px'; drag.ghost.textContent = C.fromMin(a) + '–' + C.fromMin(b); }
			function stop() { if (drag && drag.ghost.parentNode) { drag.ghost.parentNode.removeChild(drag.ghost); } drag = null; }
			// tool "change type": the blocks of this day that the drag touches get the chosen type; times and lengths stay
			var pt = null;
			function rawAt(e) { var r = col.getBoundingClientRect(); return Math.max(lo, Math.min(hi, lo + (e.clientY - r.top) / px)); }
			function ptShow() { var a = Math.min(pt.a, pt.b), b = Math.max(pt.a, pt.b); pt.ghost.style.cssText = 'top:' + ((a - lo) * px) + 'px;height:' + Math.max(2, (b - a) * px) + 'px'; }
			function ptEnd(e) {
				if (e && e.clientY != null) { pt.b = rawAt(e); pt.y1 = e.clientY; }
				var a = Math.min(pt.a, pt.b), b = Math.max(pt.a, pt.b), t = C.byId(S.cfg.types, P.drawType), from = pt.from, click = Math.abs(pt.y1 - pt.y0) < 5; pt = null;
				// a click changes exactly the block it was made on, never a neighbour the hand slipped into; a drag changes
				// the block it began on and every block whose middle it covers, so that touching an edge is not enough
				var hit = blocksOf(pattern).filter(function (x) {
					if (+x.weekday !== d) { return false; }
					if (x === from) { return true; }
					var s0 = C.toMin(x.start), e0 = C.toMin(x.end), mid = (s0 + e0) / 2;
					return click ? (!from && s0 <= a && e0 > a) : (mid >= a && mid <= b);
				}), n = hit.filter(function (x) { return x.typeId !== t.id; }).length;
				hit.forEach(function (x) { x.typeId = t.id; }); if (n) { P.preview = null; P.selBlock = null; } render();
				note(n ? tr('Type {code} set for {n} block(s). Save the pattern to keep it.', { n: n, code: t.code }) : (hit.length ? tr('These blocks already have the type {code}.', { code: t.code }) : tr('No block there. Drag across the blocks to change.')), n ? 'ok' : 'light');
			}
			function paintable(node, block) {
				node.addEventListener('pointerdown', function (e) {
					if (pt || P.tool !== 'paint' || e.button || /vp-block-x/.test(String((e.target && e.target.className) || ''))) { return; }
					if (!C.byId(S.cfg.types, P.drawType)) { note(tr('Add an appointment type first.'), 'error'); return; }
					if (!offers(entry.p, P.drawType)) { note(tr('{name} does not offer this appointment type. Choose another one, or assign it in the Practitioners tab.', { name: entry.p.name }), 'error'); return; }
					pt = { a: rawAt(e), b: rawAt(e), y0: e.clientY, y1: e.clientY, from: block || null, ghost: el('div', { class: 'vp-block vp-ghost' }) }; col.appendChild(pt.ghost); ptShow();
					if (node.setPointerCapture && e.pointerId != null) { try { node.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } }
					if (e.preventDefault) { e.preventDefault(); }
				});
				node.addEventListener('pointermove', function (e) { if (pt) { pt.b = rawAt(e); ptShow(); } });
				node.addEventListener('pointerup', function (e) { if (pt) { ptEnd(e); } });
				node.addEventListener('pointercancel', function () { if (pt) { pt = null; render(); } });
			}
			paintable(col);
			col.addEventListener('pointerdown', function (e) {
				if (e.button || (e.target !== col) || P.tool === 'paint') { return; }
				if (!C.byId(S.cfg.types, P.drawType)) { note(tr('Add an appointment type first.'), 'error'); return; }
				if (!offers(entry.p, P.drawType)) { note(tr('{name} does not offer this appointment type. Choose another one, or assign it in the Practitioners tab.', { name: entry.p.name }), 'error'); return; }
				drag = { a: minAt(e), b: minAt(e), ghost: el('div', { class: 'vp-block vp-ghost' }) }; col.appendChild(drag.ghost); paint();
				if (col.setPointerCapture && e.pointerId != null) { try { col.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } }
				if (e.preventDefault) { e.preventDefault(); }
			});
			col.addEventListener('pointermove', function (e) { if (drag) { drag.b = minAt(e); paint(); } });
			col.addEventListener('pointercancel', stop);
			col.addEventListener('pointerup', function (e) {
				if (!drag) { return; } drag.b = minAt(e);
				var a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b); stop();
				if (b - a < GRID.snap) { return; }
				pattern.blocks.push({ id: rnd(4), weekday: d, start: C.fromMin(a), end: C.fromMin(b), typeId: P.drawType, week: weekOf(pattern) }); P.preview = null; render();
			});
			blocksOf(pattern).filter(function (b) { return +b.weekday === d; }).forEach(function (b) {
				var t = C.byId(S.cfg.types, b.typeId), fit = blockFit(b, entry.p.id), n = fit.n, hex = t && C.isHex(typeColor(t, entry.p.id)) ? typeColor(t, entry.p.id) : '#D9DEE4';
				var timeEl = el('span', { class: 'vp-block-time' }, b.start + '–' + b.end);
				var foreign = t && !offers(entry.p, t.id);
				var blk = el('div', { class: 'vp-block vp-block-move' + (P.selBlock && P.selBlock === b.id ? ' vp-block-sel' : '') + (foreign ? ' vp-block-foreign' : ''), title: foreign ? tr('{name} no longer offers {code}.', { name: entry.p.name, code: t.code }) : (fit.rest ? tr('{n} slots of {d} minutes; the last {r} minutes of the block stay unused.', { n: n, d: fit.dur, r: fit.rest }) : null), style: 'top:' + ((C.toMin(b.start) - lo) * px) + 'px;height:' + ((C.toMin(b.end) - C.toMin(b.start)) * px - 2) + 'px;background:' + hex + ';color:' + C.textColorFor(hex) },
					[el('strong', {}, t ? t.code : '?'), ' · ' + n, fit.rest ? el('span', { class: 'vp-block-rest' }, ' · ' + tr('{n} left', { n: fit.rest })) : null, el('br'), timeEl,
						el('button', { type: 'button', class: 'vp-block-x', 'aria-label': tr('Remove block {day} {from}', { day: weekdayName(d), from: b.start }), onclick: function () { pattern.blocks = pattern.blocks.filter(function (x) { return x !== b; }); P.preview = null; render(); } }, '×'),
						el('div', { class: 'vp-block-resize', 'aria-hidden': 'true' })]);
				attachMove(blk, b, timeEl, mine); paintable(blk, b); col.appendChild(blk);
			});
			mine[d] = col;
			return col;
		}
		entries.forEach(function (e) { cols[e.p.id] = {}; });
		for (var d = 1; d <= 7; d++) {
			(function (d) {
				var subs = entries.map(function (e) { return el('div', { class: 'vp-sub' }, [multi ? el('div', { class: 'vp-subhead', title: e.p.name + ' – ' + e.pat.name }, e.p.name) : null, dayCol(e, d, cols[e.p.id])]); });
				days.push(el('div', { class: 'vp-day' + (multi ? ' vp-day-multi' : '') }, [el('div', { class: 'vp-dayhead' }, weekdayName(d, 'short')), el('div', { class: 'vp-subs' }, subs)]));
			})(d);
		}
		return el('div', { class: 'vp-week' + (multi ? ' vp-week-multi' : '') }, [el('div', { class: 'vp-hours', style: 'height:' + ((hi - lo) * px) + 'px' }, hours), days]);
	}
	/**
	 * Fill an empty weekly plan from the slots that stand in the calendar: the fullest of the first weeks that have slots.
	 * Nothing is written to the calendar.
	 */
	function readPlanFromCalendar(pat) {
		var P = S.plan, p = pract(pat.practitionerId), from = today();
		function done() { P.reading = ''; render(); }
		if (!p) { done(); return Promise.resolve(); }
		return loadEvents(p, from, C.addDays(from, 400), false).then(function (ev) {
			var slots = mySlots(ev, p), byWeek = {}, first = '';
			slots.forEach(function (s) { var w = C.mondayOf(s.date); (byWeek[w] = byWeek[w] || []).push(s); if (!first || w < first) { first = w; } });
			if (!first || pat.blocks.length) { done(); return null; }
			var best = first; for (var k = 0; k < 8; k++) { var w = C.addDays(first, 7 * k); if (byWeek[w] && byWeek[w].length > byWeek[best].length) { best = w; } }
			var res = C.blocksFromSlots(byWeek[best], S.cfg.types); if (!res.blocks.length) { done(); return null; }
			pat.blocks = res.blocks.map(function (b) { return Object.assign({ id: rnd(4), week: 1 }, b); });
			return save(true).then(function () { done(); note(tr('The weekly plan was empty. It was filled from the calendar, with the week from {date}. Please check it.', { date: fmtDate(best) }), 'ok'); });
		}, function (e) { done(); throw e; });
	}
	function tabPlan() {
		var P = S.plan, ps = S.cfg.practitioners;
		if (!ps.length) { return el('div', { class: 'vp-card' }, [el('p', {}, tr('Add a practitioner first.')), button(tr('Go to practitioners'), function () { S.tab = 'practitioners'; render(); }, 'primary')]); }
		if (!pract(P.practId)) { P.practId = ps[0].id; }
		var pats = patternsOf(P.practId); if (!C.byId(pats, P.patternId)) { P.patternId = pats.length ? pats[0].id : ''; }
		var own = typesOf(pract(P.practId));
		if (!C.byId(own, P.drawType)) { P.drawType = own.length ? own[0].id : ''; }
		var pat = C.byId(pats, P.patternId), kids = [];
		kids.push(el('div', { class: 'vp-row' }, [
			field(tr('Practitioner'), select(ps.map(function (x) { return [x.id, x.name]; }), P.practId, function (v) { P.practId = v; P.patternId = ''; P.preview = null; render(); })),
			pats.length ? field(tr('Weekly pattern'), select(pats.map(function (x) { return [x.id, x.name]; }), P.patternId, function (v) { P.patternId = v; P.week = 1; P.preview = null; render(); })) : null,
			button(tr('New pattern'), function () { var n = { id: rnd(4), practitionerId: P.practId, name: tr('Standard week'), blocks: [], autoWeeks: 0, cycle: 1 }; S.cfg.patterns.push(n); P.patternId = n.id; P.preview = null; render(); })]));
		if (ps.length > 1) {
			kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('Show alongside:')),
				ps.filter(function (x) { return x.id !== P.practId; }).map(function (x) {
					return el('label', { class: 'vp-check' }, [input('checkbox', !!P.also[x.id], function (v) { P.also[x.id] = v; P.weekRows = null; P.weekKey = ''; render(); }, { 'data-also': x.id }), x.name + (patternsOf(x.id).length ? '' : ' (' + tr('no pattern yet') + ')')]);
				})]));
		}
		if (!pat) { kids.push(el('p', { class: 'vp-hint' }, tr('No weekly pattern yet. Create one to start planning.'))); return el('div', { class: 'vp-card' }, kids); }
		// the calendar is the truth: an empty plan of a practitioner who already has slots is read from the calendar
		if (!pat.blocks.length && pats.length === 1 && !P.readTried[pat.id]) { P.readTried[pat.id] = true; P.reading = pat.id; guard(readPlanFromCalendar(pat)); }
		var typeOpts = S.cfg.types.map(function (t) { return [t.id, t.code + ' – ' + t.name + ' (' + durOf(t, P.practId) + ' min)']; });
		var dayOpts = [1, 2, 3, 4, 5, 6, 7].map(function (d) { return [String(d), weekdayName(d)]; });
		kids.push(field(tr('Name of the pattern'), input('text', pat.name, function (v) { pat.name = v; }), 'vp-wide'));
		// overlapping blocks are allowed (two rooms, two assistants), but usually a slip: say so
		var clash = C.overlappingBlocks(pat.blocks);
		if (clash.length) {
			kids.push(el('p', { class: 'vp-warn', id: 'vp-overlap' }, tr('Blocks overlap: {list}. Both are rolled out, so their slots lie on top of each other.', { list: clash.map(function (c) {
				return weekdayName(+c[0].weekday, 'short') + (C.cycleLength(pat) > 1 ? ' (' + tr('Week {letter}', { letter: 'ABCD'.charAt((+c[0].week || 1) - 1) }) + ')' : '') + ' ' + c[0].start + '\u2013' + c[0].end + ' / ' + c[1].start + '\u2013' + c[1].end;
			}).join('; ') })));
		}
		var cyc = C.cycleLength(pat); if (!(P.week >= 1 && P.week <= cyc)) { P.week = 1; }
		function inWeek(w) { return pat.blocks.filter(function (b) { return (+b.week || 1) === w; }); }
		kids.push(el('div', { class: 'vp-row' }, [
			field(tr('Cycle length'), select([['1', tr('1 week (every week the same)')], ['2', tr('{n} weeks', { n: 2 })], ['3', tr('{n} weeks', { n: 3 })], ['4', tr('{n} weeks', { n: 4 })]], String(cyc), function (v) {
				var n = +v, lost = pat.blocks.filter(function (b) { return (+b.week || 1) > n; });
				if (lost.length && !root.confirm(tr('Shorten the cycle? The {n} blocks of the weeks that are dropped will be removed.', { n: lost.length }))) { render(); return; }
				pat.blocks = pat.blocks.filter(function (b) { return (+b.week || 1) <= n; }); pat.cycle = n;
				if (n > 1 && !C.isDate(pat.cycleStart)) { pat.cycleStart = C.mondayOf(today()); }
				P.week = Math.min(P.week, n); P.preview = null; render();
			}, { id: 'vp-cycle' })),
			cyc > 1 ? field(tr('Week A is the week of'), input('date', pat.cycleStart || '', function (v) { if (C.isDate(v)) { pat.cycleStart = v; } P.preview = null; render(); }, { id: 'vp-cycle-start' })) : null]));
		if (cyc > 1) {
			var tabs = [], copies = [];
			for (var w = 1; w <= cyc; w++) {
				(function (w) {
					tabs.push(el('button', { type: 'button', class: 'vp-typepick vp-weektab' + (P.week === w ? ' vp-typepick-sel' : ''), 'aria-pressed': String(P.week === w), onclick: function () { P.week = w; render(); } }, weekName(w) + ' (' + inWeek(w).length + ')'));
					if (w !== P.week) {
						copies.push(el('button', { type: 'button', class: 'vp-btn vp-btn-quiet', onclick: function () {
							if (inWeek(w).length && !root.confirm(tr('Replace the {n} blocks of {week}?', { n: inWeek(w).length, week: weekName(w) }))) { return; }
							pat.blocks = pat.blocks.filter(function (b) { return (+b.week || 1) !== w; }).concat(inWeek(P.week).map(function (b) { return Object.assign({}, b, { id: rnd(4), week: w }); }));
							P.week = w; P.preview = null; render();
						} }, tr('Copy this week to {week}', { week: weekName(w) })));
					}
				})(w);
			}
			kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('Week of the cycle:')), el('div', { class: 'vp-seg' }, tabs), copies]));
			kids.push(el('p', { class: 'vp-hint' }, tr('The weeks follow each other in turn, counted from the week of {date}. This calendar week is {week}. Holidays and vacations do not shift the rhythm.', { date: fmtDate(C.mondayOf(pat.cycleStart || '2024-01-01')), week: weekName(C.cycleWeek(pat, today())) })));
		}
		kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('Show:')), el('div', { class: 'vp-seg' }, [['pattern', tr('Pattern')], ['week', tr('Calendar week')]].map(function (v) {
			return el('button', { type: 'button', class: 'vp-typepick vp-weektab' + (P.view === v[0] ? ' vp-typepick-sel' : ''), 'aria-pressed': String(P.view === v[0]), onclick: function () { P.view = v[0]; P.weekRows = null; P.weekKey = ''; render(); } }, v[1]);
		}))]));
		if (P.view === 'week') { return el('div', { class: 'vp-card' }, kids.concat(weekViewKids(pat, cyc))); }
		kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('Dragging:')),
			[['move', tr('Move and add')], ['paint', tr('Change type')]].map(function (o) { return el('button', { type: 'button', class: 'vp-typepick' + (P.tool === o[0] ? ' vp-typepick-sel' : ''), 'aria-pressed': String(P.tool === o[0]), onclick: function () { P.tool = o[0]; render(); } }, o[1]); })]));
		kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, P.tool === 'paint' ? tr('Change to:') : tr('Draw with:')),
			own.length ? null : el('span', { class: 'vp-hint' }, tr('No appointment type is assigned to this practitioner. Assign types in the Practitioners tab.')),
			own.map(function (t) { return el('button', { type: 'button', class: 'vp-typepick' + (P.drawType === t.id ? ' vp-typepick-sel' : ''), 'aria-pressed': String(P.drawType === t.id), onclick: function () { P.drawType = t.id; render(); } }, [badge(t.code, typeColor(t, P.practId)), ' ' + t.name]); })]));
		kids.push(el('p', { class: 'vp-hint' }, P.tool === 'paint' ? tr('Choose a type above, then drag across blocks or click one: they get this type. Times and lengths stay.') : tr('Drag on a day to draw a block. Drag a block to move it, also to another day, or drag its lower edge to change its length. Times snap to 15 minutes. You can also enter blocks in the table below.')));
		var shown = planEntries(pat), selB = null, selOwner = null;
		shown.forEach(function (e) { var b = C.byId(e.pat.blocks, P.selBlock); if (b) { selB = b; selOwner = e; } });
		if (selB) {
			kids.push(el('div', { class: 'vp-row vp-row-mid vp-selbar' }, [el('span', { class: 'vp-label' }, tr('Selected block: {day} {from}\u2013{to}', { day: weekdayName(+selB.weekday), from: selB.start, to: selB.end }) + (shown.length > 1 ? ' \u00B7 ' + selOwner.p.name : '')),
				field(tr('Appointment type'), select(typeOpts, selB.typeId, function (v) { selB.typeId = v; P.preview = null; render(); }, { id: 'vp-seltype' })),
				button(tr('Remove'), function () { selOwner.pat.blocks = selOwner.pat.blocks.filter(function (x) { return x !== selB; }); P.selBlock = null; P.preview = null; render(); }),
				button(tr('Deselect'), function () { P.selBlock = null; render(); }),
				el('span', { class: 'vp-hint' }, tr('To change slots that are already rolled out, use "Apply changes to the future" below.'))]));
		} else if (P.tool !== 'paint') { kids.push(el('p', { class: 'vp-hint' }, tr('Click a block to change its appointment type.'))); }
		if (shown.length > 1) { kids.push(el('p', { class: 'vp-hint' }, tr('Each day shows one column per practitioner. Draw, move and change blocks in the column of the practitioner they belong to. The table and the roll out below refer to {name}; saving stores all patterns.', { name: shown[0].p.name }))); }
		if (!pat.blocks.length) { kids.push(el('p', { class: 'vp-warn', id: 'vp-empty-pattern' }, P.reading === pat.id ? tr('Reading the weekly plan from the calendar \u2026') : tr('No weekly plan yet. Drag on a day to add times.'))); }
		kids.push(weekGrid(shown));
		var rows = inWeek(P.week).map(function (b) {
			return el('tr', {}, [
				el('td', {}, select(dayOpts, String(b.weekday), function (v) { b.weekday = +v; P.preview = null; render(); }, { 'aria-label': tr('Weekday') })),
				el('td', {}, input('time', b.start, function (v) { b.start = v; P.preview = null; render(); }, { 'aria-label': tr('From') })),
				el('td', {}, input('time', b.end, function (v) { b.end = v; P.preview = null; render(); }, { 'aria-label': tr('To') })),
				el('td', {}, select(typeOpts, b.typeId, function (v) { b.typeId = v; P.preview = null; render(); }, { 'aria-label': tr('Appointment type') })),
				(function (f) { return el('td', { class: f.rest ? 'vp-rest' : '' }, f.n + (f.rest ? ' · ' + tr('{n} min left', { n: f.rest }) : '')); })(blockFit(b, pat.practitionerId)),
				el('td', {}, button(tr('Remove'), function () { pat.blocks = pat.blocks.filter(function (x) { return x !== b; }); P.preview = null; render(); }))]);
		});
		kids.push(el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Weekday'), tr('From'), tr('To'), tr('Appointment type'), tr('Slots'), ''].map(function (h) { return el('th', {}, h); }))), el('tbody', {}, rows)]));
		kids.push(el('div', { class: 'vp-row' }, [
			button(tr('Add block'), function () { pat.blocks.push({ id: rnd(4), weekday: 1, start: '08:00', end: '12:00', typeId: P.drawType, week: P.week }); P.preview = null; render(); }),
			field(tr('Keep rolled out ahead (weeks, 0 = off)'), input('number', pat.autoWeeks || 0, function (v) { pat.autoWeeks = Math.max(0, Math.min(104, parseInt(v, 10) || 0)); render(); }, { min: '0', max: '104', step: '1' })),
			button(tr('Save pattern'), function () { guard(save().then(autoRoll)); }, 'primary'),
			button(tr('Delete pattern'), function () { if (root.confirm(tr('Delete this weekly pattern? Slots already rolled out stay in the calendar.'))) { S.cfg.patterns = S.cfg.patterns.filter(function (x) { return x.id !== pat.id; }); P.patternId = ''; guard(save().then(render)); } })]));
		if (pat.autoWeeks > 0) { kids.push(el('p', { class: 'vp-hint' }, tr('Whenever someone who may write to the calendar opens this app, the pattern is continued up to {n} weeks ahead.', { n: pat.autoWeeks }) + (pat.rolledUntil ? ' ' + tr('Continued automatically until {date}.', { date: fmtDate(pat.rolledUntil) }) : ''))); }
		var out = [el('div', { class: 'vp-card' }, kids)], pv = P.preview, box = [el('h3', {}, tr('Roll out'))];
		box.push(el('div', { class: 'vp-row' }, [
			field(tr('From'), input('date', P.from, function (v) { P.from = v; P.preview = null; render(); })),
			field(tr('To'), input('date', P.to, function (v) { P.to = v; P.preview = null; render(); })),
			el('label', { class: 'vp-check' }, [input('checkbox', P.replace, function (v) { P.replace = v; P.preview = null; render(); }), tr('Replace free slots that already exist in this period')]),
			el('label', { class: 'vp-check' }, [input('checkbox', P.skipConflicts, function (v) { P.skipConflicts = v; P.preview = null; render(); }), tr('Leave out slots that collide with other calendar entries')]),
			button(tr('Preview'), function () { guard(previewRollout(pat)); })]));
		if (pv) {
			var hol = pv.plan.skipped.filter(function (s) { return s.kind === 'holiday'; }), clo = pv.plan.skipped.filter(function (s) { return s.kind === 'closed'; }), vac = pv.plan.skipped.filter(function (s) { return s.kind === 'vacation'; });
			box.push(el('div', { class: 'vp-stats' }, [
				stat(pv.create.length, tr('slots will be created')), stat(pv.remove.length, tr('free slots will be replaced')), stat(pv.kept, tr('existing slots stay')),
				stat(hol.length, tr('public holidays left out')), stat(clo.length, tr('closed days left out')), stat(vac.length, tr('vacation days left out')),
				stat(pv.conflicts.length, tr('collisions with other entries')), stat(pv.booked.length, tr('booked slots in this period'))]));
			if (pv.stale) { box.push(el('p', { class: 'vp-warn', id: 'vp-stale' }, tr('{n} free slots in this period do not fit the pattern as it is now and stay next to the new ones. To remove them, tick "Replace free slots that already exist in this period" and preview again.', { n: pv.stale }))); }
			if (cyc > 1) { box.push(el('p', { class: 'vp-hint' }, tr('The period starts in {week}.', { week: weekName(C.cycleWeek(pat, pv.from)) }))); }
			if (pv.plan.reduced) { box.push(el('p', { class: 'vp-hint' }, tr('{n} slots are left out because of reduced staffing.', { n: pv.plan.reduced }))); }
			if (pv.misfit && pv.misfit.length) {
				box.push(el('p', { class: 'vp-warn' }, tr('{n} booked slots no longer fit the pattern. They stay unless you mark them for cancellation:', { n: pv.misfit.length })));
				box.push(el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Cancel appointment'), tr('Slot'), tr('Type'), tr('Person'), tr('Contact')].map(function (h) { return el('th', {}, h); }))),
					el('tbody', {}, pv.misfit.slice(0, 300).map(function (r) {
						var contact = [r.email, r.phone].filter(Boolean).join(' \u00B7 ');
						return el('tr', {}, [el('td', {}, input('checkbox', r.mark, function (v) { r.mark = v; }, { 'aria-label': tr('Cancel appointment') })), el('td', {}, fmtDate(r.date) + ' ' + C.fromMin(r.startMin) + '\u2013' + C.fromMin(r.endMin)),
							el('td', {}, badge(r.typeCode, r.colorHex)), el('td', {}, C.fullName(r)), el('td', {}, contact || el('span', { class: 'vp-warn' }, tr('no contact details')))]);
					}))]));
			}
			if (pv.plan.partial) { box.push(el('p', { class: 'vp-hint' }, tr('{n} slots fall into a vacation with clock times and are left out.', { n: pv.plan.partial }))); }
			if (hol.length || clo.length) { box.push(el('p', { class: 'vp-hint' }, hol.concat(clo).map(function (s) { return fmtDate(s.date) + ' ' + (s.kind === 'holiday' ? tr(s.label) : (s.label || tr('Closed'))); }).join(' · '))); }
			if (pv.conflicts.length) {
				box.push(el('p', { class: 'vp-warn' }, P.skipConflicts ? tr('These slots collide with other entries and are left out:') : tr('These slots collide with other entries and are created anyway:')));
				box.push(el('p', { class: 'vp-hint' }, pv.conflicts.slice(0, 12).map(function (s) { return fmtDate(s.date) + ' ' + C.fromMin(s.startMin) + (s.with ? ' (' + s.with + ')' : ''); }).join(' · ') + (pv.conflicts.length > 12 ? ' …' : '')));
			}
			if (pv.booked.length) {
				box.push(el('details', { class: 'vp-details', open: pv.booked.length <= 15 }, [el('summary', {}, tr('Booked slots in this period ({n}). They stay as they are.', { n: pv.booked.length })),
					el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Slot'), tr('Type'), tr('State'), tr('Person'), tr('Contact')].map(function (h) { return el('th', {}, h); }))),
						el('tbody', {}, pv.booked.slice(0, 300).map(function (r) {
							var contact = [r.email, r.phone].filter(Boolean).join(' \u00B7 ');
							return el('tr', { class: 'vp-state-' + r.state }, [el('td', {}, fmtDate(r.date) + ' ' + C.fromMin(r.startMin) + '\u2013' + C.fromMin(r.endMin)), el('td', {}, badge(r.typeCode, r.colorHex)), el('td', {}, stateLabel(r.state)),
								el('td', {}, [C.fullName(r), r.sms ? [' ', el('span', { class: 'vp-sms' }, tr('SMS'))] : null]), el('td', {}, contact || el('span', { class: 'vp-warn' }, tr('no contact details')))]);
						}))]),
					pv.booked.length > 300 ? el('p', { class: 'vp-hint' }, tr('Only the first 300 are listed. The tab "Slots" shows all of them.')) : null]));
			}
			box.push(button(pv.future ? tr('Apply to the future now') : tr('Roll out now'), function () { guard(doRollout(pat)); }, 'primary', { disabled: !pv.create.length && !pv.remove.length && !pv.days.length && !(pv.misfit || []).length }));
		}
		out.push(el('div', { class: 'vp-card' }, box));
		if (!C.isDate(P.futureFrom)) { P.futureFrom = C.addDays(today(), 1); }
		out.push(el('div', { class: 'vp-card' }, [el('h3', {}, tr('Apply changes to the future')),
			el('p', { class: 'vp-hint' }, tr('After changing types or times in the pattern: replaces the free slots from the chosen day up to the last planned day with the pattern as it is now. Booked slots stay; the preview above lists those that no longer fit.')),
			el('div', { class: 'vp-row' }, [field(tr('From'), input('date', P.futureFrom, function (v) { P.futureFrom = v; }, { id: 'vp-future-from' })), button(tr('Preview for the future'), function () { guard(previewFuture(pat)); }, 'primary')])]));
		return out;
	}
	/** Preview of replacing all free future slots from a day on with the pattern as it is now. */
	function previewFuture(pat) {
		var P = S.plan, p = pract(pat.practitionerId), from = P.futureFrom; note('');
		return Promise.resolve().then(function () {
			if (!C.isDate(from)) { throw new Error(tr('Please enter a date.')); }
			if (from < today()) { throw new Error(tr('The day must not lie in the past.')); }
			progress(tr('Reading the calendar \u2026'));
			return loadEvents(p, from, C.addDays(from, 730), false);
		}).then(function (ev) {
			progress(''); var slots = mySlots(ev, p);
			if (!slots.length) { throw new Error(tr('No slots are planned from this day on. Use "Roll out" instead.')); }
			P.from = from; P.to = slots[slots.length - 1].date; P.replace = true;
			return previewRollout(pat);
		}).then(function () { if (P.preview) { P.preview.future = true; render(); } });
	}
	function stat(n, label) { return el('div', { class: 'vp-stat' }, [el('div', { class: 'vp-stat-n' }, String(n)), el('div', {}, label)]); }
	function checkRange(from, to) {
		if (!C.isDate(from) || !C.isDate(to)) { throw new Error(tr('Please enter a start and an end date.')); }
		if (to < from) { throw new Error(tr('The end date is before the start date.')); }
		if (C.toJd(to) - C.toJd(from) > 800) { throw new Error(tr('Please choose a period of at most two years.')); }
	}
	/** Work out what a rollout would do, without changing anything. */
	function computeRollout(pat, from, to, replace, skipConflicts) {
		var p = pract(pat.practitionerId), events;
		return loadEvents(p, from, to, false).then(function (ev) { events = ev; return loadBusy(p, from, to); }).then(function (busy) {
			var plan = C.planRollout(S.cfg, pat, from, to), slots = mySlots(events, p);
			var remove = replace ? slots.filter(function (e) { return e.state === 'free' && removable(e); }) : [], keep = slots.filter(function (e) { return remove.indexOf(e) < 0; });
			var byDate = {}; keep.forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
			var create = plan.slots.filter(function (s) { return !(byDate[s.date] || []).some(function (e) { return overlaps(s, e); }); }), conflicts = [];
			if (busy.length) {
				create.forEach(function (s) {
					var a = C.zonedToUtc(s.date, s.startMin, tz()), b = C.zonedToUtc(s.date, s.endMin, tz());
					for (var i = 0; i < busy.length; i++) { if (busy[i].start < b && busy[i].end > a) { s.with = busy[i].label; conflicts.push(s); break; } }
				});
				if (skipConflicts) { create = create.filter(function (s) { return conflicts.indexOf(s) < 0; }); }
			}
			var have = {}; events.forEach(function (e) { if (e.kind === 'holiday' || e.kind === 'closed') { have[e.date] = 1; } });
			var days = plan.skipped.filter(function (s) { return s.kind !== 'vacation' && !have[s.date]; });
			var fits = {}; plan.slots.forEach(function (x) { var t = C.byId(S.cfg.types, x.typeId); fits[x.date + '|' + x.startMin + '|' + x.endMin + '|' + (t ? t.code : '')] = 1; });
			// free slots that stay although the pattern as it is now would not produce them: the old pattern would lie below the new one
			var stale = replace ? [] : slots.filter(function (e) { return e.state === 'free' && removable(e) && !fits[e.date + '|' + e.startMin + '|' + e.endMin + '|' + e.typeCode]; });
			// booked slots that the pattern as it is now would no longer produce: the user decides whether to cancel them
			var misfit = replace ? slots.filter(function (e) { return e.state === 'booked' && removable(e) && !fits[e.date + '|' + e.startMin + '|' + e.endMin + '|' + e.typeCode]; }) : [];
			misfit.forEach(function (e) { e.mark = false; });
			return { plan: plan, create: create, remove: remove, kept: keep.length, days: days, conflicts: conflicts, from: from, to: to, misfit: misfit, stale: stale.length, booked: slots.filter(function (e) { return C.hasPerson(e.state); }) };
		});
	}
	function previewRollout(pat) {
		var P = S.plan; note('');
		return Promise.resolve().then(function () {
			checkRange(P.from, P.to);
			pat.blocks.forEach(function (b) { if (!b.start || !b.end || C.toMin(b.end) <= C.toMin(b.start)) { throw new Error(tr('A block ends before it starts. Please correct the times.')); } });
			progress(tr('Reading the calendar …'));
			return computeRollout(pat, P.from, P.to, P.replace, P.skipConflicts);
		}).then(function (pv) { progress(''); P.preview = pv; render(); });
	}
	/** Carry out a computed rollout and log it so that it can be undone. */
	function executeRollout(pat, pv, action, marked) {
		marked = marked || [];
		var p = pract(pat.practitionerId), batch = rnd(6), prefix = S.cfg.settings.cancelPrefix;
		// the pattern that is rolled out is stored first, so that it cannot differ from what stands in the calendar
		return save(true).then(function () { return calsFor(p, pv.create.map(function (s) { return s.date; }).concat(pv.days.map(function (s) { return s.date; }))).then(function (cals) {
			var jobs = pv.remove.map(function (e) { return function () { return D.deleteEvent(e.href, e.etag); }; });
			return (jobs.length ? runJobs(jobs, tr('Removing free slots')) : Promise.resolve()).then(function () {
				var make = pv.create.map(function (s) { var t = C.byId(S.cfg.types, s.typeId); return createJob(p, cals, { d: s.date, s: s.startMin, e: s.endMin, c: t.code, h: typeColor(t, p.id), f: t.paid ? 1 : 0 }, batch); });
				pv.days.forEach(function (d) {
					make.push(function () {
						var uid = 'vp-day-' + rnd(8), ev = { uid: uid, kind: d.kind, label: d.kind === 'holiday' ? tr(d.label) : (d.label || tr('Closed')), date: d.date, endDate: d.date, batch: batch };
						return D.createEvent(cals[C.parseYmd(d.date).y].href, uid, C.buildIcs(ev, prefix));
					});
				});
				return make.length ? runJobs(make, tr('Writing calendar entries')) : null;
			}).then(function () { return marked.length ? runJobs(marked.map(function (e) { return function () { return putSlot(e, { state: 'cancel' }); }; }), tr('Marking for cancellation')) : null; });
		}).then(function () {
			// the waiting list is created with the first rollout, so that it exists before the first person is added
			return ensureWaitList().then(function (r) { if (r.failed.length && root.console) { root.console.warn('VisitPlan: waiting lists: ' + r.failed.join(' ')); } });
		}).then(function () {
			if (action !== 'autoRoll') { return null; }
			pat.rolledUntil = pv.to; return save(true);
		}).then(function () {
			return logAdd(action, { pattern: pat.name, name: p.name, from: fmtDate(pv.from), to: fmtDate(pv.to), n: pv.create.length, r: pv.remove.length },
				{ practId: p.id, from: pv.from, to: pv.to, batch: batch, removed: pv.remove.map(compact), marked: marked.map(function (e) { return e.uid; }) });
		});
		});
	}
	function doRollout(pat) {
		var P = S.plan, pv = P.preview, n = pv.create.length, marked = (pv.misfit || []).filter(function (e) { return e.mark; });
		return executeRollout(pat, pv, pv.future ? 'applyFuture' : 'rollout', marked).then(function () { P.preview = null; render(); note(tr('{n} slots were written to the calendar.', { n: n }), 'ok'); });
	}
	/** Continue every pattern that asks for it up to its number of weeks ahead. Runs when the app is opened. */
	function autoRoll() {
		var chain = Promise.resolve(), total = 0, t0 = today();
		S.cfg.patterns.forEach(function (pat) {
			var weeks = +pat.autoWeeks || 0, p = pract(pat.practitionerId); if (!weeks || !p || !pat.blocks.length) { return; }
			var target = C.addDays(t0, weeks * 7), from = pat.rolledUntil && pat.rolledUntil >= t0 ? C.addDays(pat.rolledUntil, 1) : t0;
			if (from > target) { return; }
			chain = chain.then(function () { return computeRollout(pat, from, target, false, true); }).then(function (pv) {
				if (!pv.create.length && !pv.days.length) { pat.rolledUntil = target; return save(true); }
				total += pv.create.length; return executeRollout(pat, pv, 'autoRoll');
			}).catch(function (e) { if (root.console) { root.console.warn('VisitPlan: automatic rollout skipped for "' + pat.name + '": ' + (e && e.message)); } });
		});
		return chain.then(function () { progress(''); render(); if (total) { note(tr('Weekly patterns were continued automatically: {n} new slots.', { n: total }), 'ok'); } });
	}

	// ---------- calendar week inside the weekly pattern tab ----------
	function weekPracts() { return [pract(S.plan.practId)].concat(alsoPracts()).filter(Boolean); }
	function weekKeyOf(ws) { return weekPracts().map(function (p) { return p.id; }).join(',') + '|' + ws; }
	function reloadWeek() { S.plan.weekRows = null; S.plan.weekKey = ''; render(); return Promise.resolve(); }
	/** Read the slots of one week for every practitioner shown: { practitionerId: rows }. */
	function loadWeek(ws) {
		var P = S.plan, key = weekKeyOf(ws), out = {}, chain = Promise.resolve(); P.weekLoading = key;
		weekPracts().forEach(function (p) { chain = chain.then(function () { return loadEvents(p, ws, C.addDays(ws, 6), false).then(function (ev) { out[p.id] = mySlots(ev, p); }); }); });
		return chain.then(function () { P.weekRows = out; P.weekKey = key; P.weekLoading = null; render(); },
			function (e) { weekPracts().forEach(function (p) { out[p.id] = out[p.id] || []; }); P.weekRows = out; P.weekKey = key; P.weekLoading = null; render(); throw e; });
	}
	/**
	 * Note new slots of a type on one day of the real week, in the time span that was dragged.
	 * They are written to the calendar with the roll out, like every other change in the week.
	 */
	function addWeekSlots(p, date, a, b, t) {
		var P = S.plan; t = t || C.byId(S.cfg.types, P.drawType);
		if (!t) { note(tr('Add an appointment type first.'), 'error'); return; }
		if (C.zonedToUtc(date, a, tz()).getTime() <= nowMs()) { note(tr('Slots can only be added in the future.'), 'error'); return; }
		var taken = ((P.weekRows || {})[p.id] || []).filter(function (r) { return r.date === date && !(P.pend[r.uid] && P.pend[r.uid].gone); }).map(function (r) { return P.pend[r.uid] ? Object.assign({}, r, P.pend[r.uid]) : r; })
			.concat(P.pendNew.filter(function (v) { return v.pid === p.id && v.date === date; }));
		var cand = C.regroup([{ date: date, startMin: a, endMin: b }], durOf(t, p.id)).filter(function (s) { return !taken.some(function (e) { return e.startMin < s.endMin && e.endMin > s.startMin; }); });
		if (!cand.length) { note(tr('There is no room here for a slot of {min} minutes.', { min: durOf(t, p.id) }), 'error'); return; }
		P.pendNew = P.pendNew.concat(cand.map(function (f) { return { id: rnd(4), pid: p.id, date: date, startMin: f.startMin, endMin: f.endMin, typeId: t.id }; }));
		render(); note('');
	}
	var lastDrag = 0;
	/** Slots that may be changed by dragging in the calendar week: free and in the future. */
	function editable(r) { return r.state === 'free' && removable(r); }
	/** Note a change of a real slot (time or type) without writing it; it is rolled out on confirmation. */
	function stage(r0, ch) {
		var P = S.plan, cur = Object.assign({}, P.pend[r0.uid] || {}, ch);
		if (cur.startMin === r0.startMin && cur.endMin === r0.endMin) { delete cur.startMin; delete cur.endMin; }
		if (cur.typeCode === r0.typeCode) { delete cur.typeCode; }
		if (Object.keys(cur).length) { P.pend[r0.uid] = cur; } else { delete P.pend[r0.uid]; }
	}
	/**
	 * Give the free slots of one practitioner that lie in [a, b) on a day another type, as a change that is not rolled out yet.
	 * Same length: the slots keep their place. Another length: their time is cut anew into slots of the type.
	 */
	function paintSpan(p, date, a, b, t) {
		var P = S.plan, skipped = 0, hit = [], spans = [], same = true;
		if (!t) { return { ok: false, msg: tr('Add an appointment type first.') }; }
		if (b - a < 1) { b = a + 1; }
		var rows = ((P.weekRows || {})[p.id] || []).filter(function (r) { return r.date === date && !(P.pend[r.uid] && P.pend[r.uid].gone); });
		var virt = P.pendNew.filter(function (v) { return v.pid === p.id && v.date === date; });
		rows.forEach(function (r0) {
			var r = P.pend[r0.uid] ? Object.assign({}, r0, P.pend[r0.uid]) : r0;
			if (!(r.startMin < b && r.endMin > a)) { return; }
			if (!editable(r0)) { skipped++; return; }
			hit.push(r0); spans.push({ date: date, startMin: r.startMin, endMin: r.endMin }); if (r.endMin - r.startMin !== durOf(t, p.id)) { same = false; }
		});
		var over = virt.filter(function (v) { return v.startMin < b && v.endMin > a; }), kept = skipped ? tr('{n} slots are booked, dropped or in the past and keep their type.', { n: skipped }) : '';
		over.forEach(function (v) { spans.push({ date: date, startMin: v.startMin, endMin: v.endMin }); });
		if (!spans.length) { return { ok: false, none: !skipped, msg: kept || tr('There is no free slot here to change.') }; }
		if (same && !over.length) {
			hit.forEach(function (r0) { stage(r0, { typeCode: t.code }); });
		} else {
			var fresh = C.regroup(spans, durOf(t, p.id));
			if (!fresh.length) { return { ok: false, msg: tr('There is no room here for a slot of {min} minutes.', { min: durOf(t, p.id) }) + ' ' + tr('Drag across several slots, so that their time adds up.') }; }
			hit.forEach(function (r0) { P.pend[r0.uid] = { gone: true }; });
			P.pendNew = P.pendNew.filter(function (v) { return over.indexOf(v) < 0; }).concat(fresh.map(function (f) { return { id: rnd(4), pid: p.id, date: date, startMin: f.startMin, endMin: f.endMin, typeId: t.id }; }));
		}
		return { ok: true, msg: kept };
	}
	/**
	 * Drag a type from the row above the week and drop it: the free slot under the pointer gets that type,
	 * an empty spot gets a new slot. Only the place of the drop counts, not the way there. A plain click only selects the type.
	 */
	function startBrush(t, e) {
		if (e.button || typeof document === 'undefined' || typeof document.elementFromPoint !== 'function') { return; }
		var st = { cur: null, moved: false, x: e.clientX, y: e.clientY }, px = 1.4;
		function clear() { if (st.cur && st.cur.ghost.parentNode) { st.cur.ghost.parentNode.removeChild(st.cur.ghost); } st.cur = null; }
		function move(ev) {
			if (!st.moved && Math.abs(ev.clientX - st.x) + Math.abs(ev.clientY - st.y) < 8) { return; }
			st.moved = true; if (document.body) { document.body.style.cursor = 'copy'; }
			var node = document.elementFromPoint(ev.clientX, ev.clientY);
			while (node && !(node.getAttribute && node.getAttribute('data-lo'))) { node = node.parentNode; }
			if (ev.preventDefault) { ev.preventDefault(); }
			if (!node || !node.getAttribute) { clear(); return; }
			var lo = +node.getAttribute('data-lo'), m = lo + (ev.clientY - node.getBoundingClientRect().top) / px;
			if (!st.cur || st.cur.node !== node) { clear(); st.cur = { node: node, pid: node.getAttribute('data-pract'), date: node.getAttribute('data-date'), ghost: el('div', { class: 'vp-block vp-ghost' }, t.code) }; node.appendChild(st.cur.ghost); }
			st.cur.m = m; st.cur.ghost.style.cssText = 'pointer-events:none;top:' + ((Math.floor(m / GRID.snap) * GRID.snap - lo) * px) + 'px;height:' + Math.max(8, durOf(t, st.cur.pid) * px) + 'px';
		}
		function up(ev) {
			document.removeEventListener('pointermove', move, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true);
			if (document.body) { document.body.style.cursor = ''; }
			if (!st.moved) { return; }
			if (ev && ev.type === 'pointerup') { move(ev); }
			var c = st.cur; clear(); lastDrag = Date.now(); S.plan.drawType = t.id;
			var p = c ? pract(c.pid) : null;
			if (!p) { render(); note(tr('Drop the type on a day in the week.'), 'error'); return; }
			var res = paintSpan(p, c.date, c.m, c.m + 1, t);
			if (res.none) { var a = Math.floor(c.m / GRID.snap) * GRID.snap; render(); addWeekSlots(p, c.date, a, a + durOf(t, p.id), t); return; }
			render(); note(res.msg, res.ok ? 'ok' : 'error');
		}
		document.addEventListener('pointermove', move, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
		if (e.preventDefault) { e.preventDefault(); }
	}
	function pendingCount() { return Object.keys(S.plan.pend).length + S.plan.pendNew.length; }
	function dropPending() { S.plan.pend = {}; S.plan.pendNew = []; }
	/** Write the noted changes of the shown week to the calendar, as one logged action that can be undone. */
	function rollOutPending(ws) {
		var P = S.plan, jobs = [], items = [], removed = [], ids = [], batch = rnd(6), chain = Promise.resolve(), n = 0;
		function seen(p) { if (ids.indexOf(p.id) < 0) { ids.push(p.id); } }
		weekPracts().forEach(function (p) {
			((P.weekRows || {})[p.id] || []).forEach(function (r) {
				var pe = P.pend[r.uid]; if (!pe || !editable(r)) { return; }
				n++; seen(p);
				if (pe.gone) { removed.push(Object.assign(compact(r), { p: p.id })); jobs.push(function () { return D.deleteEvent(r.href, r.etag); }); return; }
				var ch = {}, t = pe.typeCode ? typeByCode(pe.typeCode) : null;
				if (pe.startMin !== undefined) { Object.assign(ch, timesFor(r.date, pe.startMin, pe.endMin)); }
				if (t) { ch.typeCode = t.code; ch.colorHex = typeColor(t, p.id); ch.paid = !!t.paid; }
				items.push({ u: r.uid, c: r.typeCode, h: r.colorHex, f: r.paid ? 1 : 0, s: r.startMin, e: r.endMin });
				jobs.push(function () { return putSlot(r, ch); });
			});
			var fresh = P.pendNew.filter(function (v) { return v.pid === p.id && C.byId(S.cfg.types, v.typeId); });
			if (!fresh.length) { return; }
			seen(p);
			chain = chain.then(function () { return calsFor(p, fresh.map(function (v) { return v.date; })); }).then(function (cals) {
				fresh.forEach(function (v) { var t = C.byId(S.cfg.types, v.typeId); n++; jobs.push(createJob(p, cals, { d: v.date, s: v.startMin, e: v.endMin, c: t.code, h: typeColor(t, p.id), f: t.paid ? 1 : 0 }, batch)); });
			});
		});
		return chain.then(function () {
			// deletions are queued before the slots that take their place
			if (!jobs.length) { dropPending(); return reloadWeek(); }
			return runJobs(jobs, tr('Writing calendar entries')).then(function () { dropPending(); return logAdd('weekEdit', { n: n, from: fmtDate(ws), to: fmtDate(C.addDays(ws, 6)) }, { practIds: ids, from: ws, to: C.addDays(ws, 6), batch: batch, items: items, removed: removed }); })
				.then(reloadWeek).then(function () { note(tr('{n} changes were rolled out.', { n: n }), 'ok'); }, function (e) { dropPending(); reloadWeek(); throw e; });
		});
	}
	function realGrid(entries, ws) {
		var lo = 7 * 60, hi = 19 * 60, px = 1.4, days = [], hours = [], multi = entries.length > 1;
		entries.forEach(function (en) { en.rows.forEach(function (r) { lo = Math.min(lo, Math.floor(r.startMin / 60) * 60); hi = Math.max(hi, Math.ceil(r.endMin / 60) * 60); }); en.blocked = C.blockedDays(S.cfg, en.p.id, ws, C.addDays(ws, 6)); });
		for (var h = lo; h <= hi; h += 60) { hours.push(el('span', { style: 'top:' + ((h - lo) * px - 8) + 'px' }, C.fromMin(h))); }
		function dayCol(en, d) {
			var p = en.p, date = C.addDays(ws, d - 1), col = el('div', { class: 'vp-daycol vp-daycol-real' + (en.blocked[date] ? ' vp-daycol-off' : ''), style: 'height:' + ((hi - lo) * px) + 'px', 'data-date': date, 'data-pract': p.id, 'data-lo': String(lo) }), drag = null;
			function minAt(e) { var r = col.getBoundingClientRect(), m = lo + (e.clientY - r.top) / px; m = Math.round(m / GRID.snap) * GRID.snap; return Math.max(lo, Math.min(hi, m)); }
			function paint() { var a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b); drag.ghost.style.cssText = 'top:' + ((a - lo) * px) + 'px;height:' + Math.max(2, (b - a) * px) + 'px'; drag.ghost.textContent = C.fromMin(a) + '–' + C.fromMin(b); }
			function stop() { if (drag && drag.ghost.parentNode) { drag.ghost.parentNode.removeChild(drag.ghost); } drag = null; }
			var P = S.plan, dayRows = en.rows.filter(function (r) { return r.date === date && !(P.pend[r.uid] && P.pend[r.uid].gone); }), shown = dayRows.map(function (r0) { return P.pend[r0.uid] ? Object.assign({}, r0, P.pend[r0.uid]) : r0; });
			var virt = P.pendNew.filter(function (v) { return v.pid === p.id && v.date === date; });
			function capture(node, e) { if (node.setPointerCapture && e.pointerId != null) { try { node.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } } if (e.preventDefault) { e.preventDefault(); } }
			// tool "change type": the free slots the drag touches get the chosen type, as a change that is not rolled out yet
			var pt = null;
			function paintStart(node, e) { pt = { a: minAt(e), b: minAt(e), ghost: el('div', { class: 'vp-block vp-ghost' }) }; col.appendChild(pt.ghost); paintShow(); capture(node, e); }
			function paintShow() { var a = Math.min(pt.a, pt.b), b = Math.max(pt.a, pt.b); pt.ghost.style.cssText = 'top:' + ((a - lo) * px) + 'px;height:' + Math.max(2, (b - a) * px) + 'px'; pt.ghost.textContent = C.fromMin(a) + '\u2013' + C.fromMin(b); }
			function paintEnd(e) {
				pt.b = minAt(e); var a = Math.min(pt.a, pt.b), b = Math.max(pt.a, pt.b); pt = null; lastDrag = Date.now();
				var res = paintSpan(p, date, a, b, C.byId(S.cfg.types, P.drawType)); render(); note(res.msg, res.ok ? 'ok' : 'error');
			}
			col.addEventListener('pointerdown', function (e) {
				if (e.button || e.target !== col) { return; }
				if (P.tool === 'paint') { paintStart(col, e); return; }
				drag = { a: minAt(e), b: minAt(e), ghost: el('div', { class: 'vp-block vp-ghost' }) }; col.appendChild(drag.ghost); paint();
				if (col.setPointerCapture && e.pointerId != null) { try { col.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ } }
				if (e.preventDefault) { e.preventDefault(); }
			});
			col.addEventListener('pointermove', function (e) { if (pt) { pt.b = minAt(e); paintShow(); } else if (drag) { drag.b = minAt(e); paint(); } });
			col.addEventListener('pointercancel', function () { stop(); if (pt) { pt = null; render(); } });
			col.addEventListener('pointerup', function (e) {
				if (pt) { paintEnd(e); return; }
				if (!drag) { return; } drag.b = minAt(e);
				var a = Math.min(drag.a, drag.b), b = Math.max(drag.a, drag.b); stop();
				if (b - a >= GRID.snap) { addWeekSlots(p, date, a, b); }
			});
			// slots at the same time stand side by side instead of covering each other
			var lanes = [], laneOf = [], order = shown.map(function (r, i) { return i; }).sort(function (a, b) { return shown[a].startMin - shown[b].startMin || shown[a].endMin - shown[b].endMin; });
			order.forEach(function (i) { var k = 0; while (k < lanes.length && lanes[k] > shown[i].startMin) { k++; } lanes[k] = shown[i].endMin; laneOf[i] = k; });
			var nLanes = Math.max(1, lanes.length);
			function laneCss(i) { return nLanes < 2 ? '' : ';left:calc(' + (laneOf[i] * 100 / nLanes) + '% + 2px);right:auto;width:calc(' + (100 / nLanes) + '% - 4px)'; }
			shown.forEach(function (r, idx) {
				var r0 = dayRows[idx], pe = P.pend[r0.uid], t = typeByCode(r.typeCode), name = C.fullName(r);
				var hex = pe && pe.typeCode && t ? typeColor(t, p.id) : (C.isHex(r.colorHex) ? r.colorHex : (t && C.isHex(t.color) ? t.color : '#D9DEE4'));
				var label = C.fromMin(r.startMin) + ' ' + r.typeCode + (C.hasPerson(r.state) && name ? ': ' + name : '');
				var mv = null, btn = el('button', { type: 'button', 'data-uid': r0.uid, class: 'vp-slot vp-slot-' + r.state + (removable(r) ? '' : ' vp-slot-past') + (pe ? ' vp-slot-pending' : '') + (editable(r0) ? ' vp-slot-grab' : ''), title: label + ' · ' + stateLabel(r.state) + (multi ? ' · ' + p.name : ''),
					'aria-label': fmtDate(r.date) + ' ' + label + ', ' + stateLabel(r.state) + (multi ? ', ' + p.name : ''), style: 'top:' + ((r.startMin - lo) * px) + 'px;height:' + Math.max(8, (r.endMin - r.startMin) * px - 1) + 'px;background:' + hex + ';color:' + C.textColorFor(hex) + laneCss(idx),
					onclick: function () { if (Date.now() - lastDrag < 400) { return; } openBooking(r0, true, reloadWeek); } }, (pe ? '\u270E ' : '') + label);
				// drag a slot up or down to move it; the change waits until it is rolled out
				btn.addEventListener('pointerdown', function (e) { if (e.button) { return; } if (P.tool === 'paint') { paintStart(btn, e); return; } mv = { y: e.clientY, d: 0 }; capture(btn, e); });
				btn.addEventListener('pointermove', function (e) {
					if (pt) { pt.b = minAt(e); paintShow(); return; } if (!mv) { return; }
					mv.d = Math.round((e.clientY - mv.y) / px / GRID.snap) * GRID.snap; btn.style.top = ((r.startMin + mv.d - lo) * px) + 'px';
				});
				btn.addEventListener('pointercancel', function () { if (pt || mv) { pt = null; mv = null; render(); } });
				btn.addEventListener('pointerup', function (e) {
					if (pt) { paintEnd(e); return; } if (!mv) { return; }
					var d = mv.d; mv = null; if (!d) { return; } lastDrag = Date.now();
					var a = r.startMin + d, b = r.endMin + d, msg = '';
					if (!editable(r0)) { msg = tr('Only free slots in the future can be moved by dragging. Change other slots in the dialog.'); }
					else if (a < 0 || b > 1440 || C.zonedToUtc(date, a, tz()).getTime() <= nowMs()) { msg = tr('A slot can only be moved to a time in the future.'); }
					else if (shown.some(function (x, i) { return i !== idx && x.startMin < b && x.endMin > a; }) || virt.some(function (x) { return x.startMin < b && x.endMin > a; })) { msg = tr('There is another slot at that time.'); }
					else { stage(r0, { startMin: a, endMin: b }); }
					render(); note(msg, 'error');
				});
				col.appendChild(btn);
			});
			// slots that only exist as a change so far
			virt.forEach(function (v) {
				var t = C.byId(S.cfg.types, v.typeId), hex = t ? typeColor(t, p.id) : '#D9DEE4', label = C.fromMin(v.startMin) + ' ' + (t ? t.code : '?');
				col.appendChild(el('button', { type: 'button', class: 'vp-slot vp-slot-free vp-slot-pending', 'data-new': v.id, title: label + ' \u00B7 ' + tr('not rolled out yet'), style: 'top:' + ((v.startMin - lo) * px) + 'px;height:' + Math.max(8, (v.endMin - v.startMin) * px - 1) + 'px;background:' + hex + ';color:' + C.textColorFor(hex) }, '\u270E ' + label));
			});
			return col;
		}
		for (var d = 1; d <= 7; d++) {
			(function (d) {
				var date = C.addDays(ws, d - 1), pd = C.parseYmd(date), off = entries[0].blocked[date];
				// a holiday or closed day holds for everyone; a vacation is shown in the column of the practitioner it belongs to
				var all = off && off.kind !== 'vacation' ? (off.kind === 'holiday' ? tr(off.label) : (off.label || tr('Closed'))) : '';
				var subs = entries.map(function (en) {
					var mine = en.blocked[date], vac = mine && mine.kind === 'vacation';
					return el('div', { class: 'vp-sub' }, [multi ? el('div', { class: 'vp-subhead', title: en.p.name }, en.p.name + (vac ? ' – ' + tr('Vacation') : '')) : null, dayCol(en, d)]);
				});
				var single = !multi && entries[0].blocked[date] && entries[0].blocked[date].kind === 'vacation' ? tr('Vacation') : '';
				days.push(el('div', { class: 'vp-day' + (multi ? ' vp-day-multi' : '') }, [el('div', { class: 'vp-dayhead', title: all || single || null }, weekdayName(d, 'short') + ' ' + pd.d + '.' + pd.m + '.' + (all || single ? ' – ' + (all || single) : '')), el('div', { class: 'vp-subs' }, subs)]));
			})(d);
		}
		return el('div', { class: 'vp-week vp-week-real' + (multi ? ' vp-week-multi' : '') }, [el('div', { class: 'vp-hours', style: 'height:' + ((hi - lo) * px) + 'px' }, hours), days]);
	}
	function weekViewKids(pat, cyc) {
		var P = S.plan; if (!C.isDate(P.weekStart)) { P.weekStart = C.mondayOf(today()); }
		var ws = P.weekStart, key = weekKeyOf(ws);
		function go(v) {
			if (pendingCount() && !root.confirm(tr('Discard the changes that are not rolled out yet?'))) { render(); return; }
			dropPending(); P.weekStart = C.mondayOf(v); P.weekRows = null; P.weekKey = ''; render();
		}
		var kids = [el('div', { class: 'vp-row vp-row-mid' }, [
			button('‹', function () { go(C.addDays(ws, -7)); }, '', { 'aria-label': tr('Previous week'), id: 'vp-week-prev' }),
			field(tr('Week of'), input('date', ws, function (v) { if (C.isDate(v)) { go(v); } }, { id: 'vp-week-date' })),
			button('›', function () { go(C.addDays(ws, 7)); }, '', { 'aria-label': tr('Next week'), id: 'vp-week-next' }),
			button(tr('This week'), function () { go(today()); }),
			el('span', { class: 'vp-label' }, fmtDate(ws) + ' – ' + fmtDate(C.addDays(ws, 6)) + (cyc > 1 ? ' · ' + weekName(C.cycleWeek(pat, ws)) : ''))])];
		kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('Dragging:')),
			[['move', tr('Move and add')], ['paint', tr('Change type')]].map(function (o) { return el('button', { type: 'button', class: 'vp-typepick' + (P.tool === o[0] ? ' vp-typepick-sel' : ''), 'aria-pressed': String(P.tool === o[0]), onclick: function () { P.tool = o[0]; render(); } }, o[1]); })]));
		kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, P.tool === 'paint' ? tr('Change to:') : tr('Add with:')),
			typesOf(pract(P.practId)).map(function (t) { return el('button', { type: 'button', class: 'vp-typepick' + (P.drawType === t.id ? ' vp-typepick-sel' : ''), 'aria-pressed': String(P.drawType === t.id), title: tr('Click to choose, or drag onto a slot to change its type'), onclick: function () { P.drawType = t.id; render(); }, onpointerdown: function (e) { startBrush(t, e); } }, [badge(t.code, typeColor(t, P.practId)), ' ' + t.name]); })]));
		if (P.weekKey !== key || !P.weekRows) {
			if (P.weekLoading !== key) { guard(loadWeek(ws)); }
			kids.push(el('p', { class: 'vp-hint' }, tr('Loading …'))); return kids;
		}
		var entries = weekPracts().map(function (p) { return { p: p, rows: P.weekRows[p.id] || [] }; }), n = 0, booked = 0;
		entries.forEach(function (en) { n += en.rows.length; booked += en.rows.filter(function (r) { return C.hasPerson(r.state); }).length; });
		kids.push(el('p', { class: 'vp-hint' }, tr('{n} slots in this week, {b} of them booked.', { n: n, b: booked })));
		kids.push(el('ul', { class: 'vp-howto' }, (P.tool === 'paint' ? [tr('Choose a type above, then drag across slots: they get this type.')] : [tr('Click a slot: book it or change it.'), tr('Drag a slot up or down: move it.'), tr('Drag on an empty area: add slots.')])
			.concat([tr('Drag a type from the row above onto a slot and let go: the slot gets this type. On an empty spot you get a new slot.'), tr('Nothing is written to the calendar until you press \u201CRoll out changes\u201D.')]).map(function (x) { return el('li', {}, x); })));
		if (!n) {
			// an empty week, for example the current year when planning starts next year: jump to where the slots are
			kids.push(el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-warn' }, tr('No slots in this week.')), button(tr('Go to the next week with slots'), function () {
				var p = pract(P.practId), chain = Promise.resolve(), first = '';
				weekPracts().forEach(function (q) { chain = chain.then(function () { return loadEvents(q, ws, C.addDays(ws, 730), false); }).then(function (ev) { mySlots(ev, q).forEach(function (s) { if (!first || s.date < first) { first = s.date; } }); }); });
				guard(chain.then(function () { if (!first) { note(tr('No slots were found for {name} in the two years after this week.', { name: p ? p.name : '' }), 'error'); return; } go(first); }));
			}, 'primary', { id: 'vp-week-first' })]));
		}
		// the calendar is the truth: the pattern can be read back from the slots of the shown week
		var mineRows = (P.weekRows[P.practId] || []).filter(function (r) { return !(P.pend[r.uid]); });
		if (mineRows.length) {
			kids.push(el('div', { class: 'vp-row vp-row-mid' }, [button(tr('Use this week as the weekly plan'), function () {
				var res = C.blocksFromSlots(mineRows, S.cfg.types), wk = cyc > 1 ? C.cycleWeek(pat, ws) : 1;
				if (!res.blocks.length) { note(tr('There are no slots in this week to take over.'), 'error'); return; }
				if (!root.confirm(tr('Use the slots of this week as the weekly plan \u201C{name}\u201D? The calendar stays as it is.', { name: pat.name }))) { return; }
				pat.blocks = pat.blocks.filter(function (b) { return (+b.week || 1) !== wk; }).concat(res.blocks.map(function (b) { return Object.assign({ id: rnd(4), week: wk }, b); }));
				P.week = wk; P.view = 'pattern'; P.preview = null;
				guard(save(true).then(function () { render(); note(tr('Done. The weekly plan now matches the week from {date}.', { date: fmtDate(ws) }) + (res.unknown ? ' ' + tr('{n} slots have a type that no longer exists and were left out.', { n: res.unknown }) : ''), 'ok'); }));
			}, '', { id: 'vp-take-week' })]));
		}
		var nPend = pendingCount();
		if (nPend) {
			kids.push(el('div', { class: 'vp-row vp-row-mid vp-pending', id: 'vp-pending' }, [el('strong', {}, tr('{n} changes are not rolled out yet.', { n: nPend })),
				button(tr('Discard changes'), function () { dropPending(); note(''); render(); }),
				button(tr('Roll out changes'), function () { if (root.confirm(tr('Write {n} changes to the calendar?', { n: nPend }))) { guard(rollOutPending(ws)); } }, 'primary')]));
		}
		kids.push(realGrid(entries, ws));
		return kids;
	}

	// ---------- tab: slots ----------
	function visibleRows() {
		var F = S.slots; return (F.rows || []).filter(function (r) { return (!F.type || r.typeCode === F.type) && (!F.state || r.state === F.state) && (!F.weekday || String(C.weekday(r.date)) === F.weekday); });
	}
	function loadSlots() {
		var F = S.slots, p = pract(F.practId); note(''); applyOptions();
		return Promise.resolve().then(function () { checkRange(F.from, F.to); progress(tr('Reading the calendar \u2026')); return loadEvents(p, F.from, F.to, false); })
			.then(function (events) {
				progress(''); F.rows = mySlots(events, p);
				var link = !!appUrl(), dirty = F.rows.filter(function (r) { return r.dirty || (link && r.noLink && removable(r)); });
				if (!dirty.length || F.syncing) {
					F.syncing = false;
					// the waiting list, for slots patients gave back; lists of all practitioners, as near slots go to anyone who fits
					return loadWaiters().then(function (ws) { F.waiters = ws; render(); }, function () { F.waiters = []; render(); });
				}
				// Entries filled in or cleared in the calendar app: write title, state and template back in full, then read again.
				F.syncing = true;
				return runJobs(dirty.map(function (r) { return function () { return putSlot(r, {}); }; }), tr('Taking over changes from the calendar')).then(loadSlots, function (e) { F.syncing = false; render(); throw e; });
			});
	}
	var FREE = { state: 'free', person: '', firstName: '', email: '', phone: '', sms: false, note: '', reason: '', offRef: '', freedBy: '' };
	/** A service reserved the slot until a moment that has passed and did not release it. */
	function expired(r) { var u = C.hasPerson(r.state) ? C.reservedUntil(r.note, tz()) : null; return !!u && u.getTime() < nowMs(); }
	/** Why and when a cancellation was done, kept in the entry. */
	function doneReason(r) { return (r.reason ? r.reason + '; ' : '') + tr('cancelled on {date} by {user}', { date: fmtDate(today()), user: S.uid || '?' }); }
	/** Colours the Calendar app can show, for the states of slots that do not take place. */
	function stateColor(key, label) {
		var s = S.cfg.settings, cur = C.isHex(s[key]) ? s[key].toUpperCase() : C.DISPLAY[key], list = C.PASTELS.concat([['Salmon', '#FFA07A'], ['Silver', '#C0C0C0'], ['Gainsboro', '#DCDCDC']]);
		if (!list.some(function (c) { return c[1] === cur; })) { list = list.concat([[cur, cur]]); }
		return select(list.map(function (c) { return [c[1], c[0]]; }), cur, function (v) { s[key] = v; render(); }, { 'aria-label': (label || '') + ': ' + tr('Colour') });
	}
	function stateLabel(s) { return s === 'booked' ? tr('booked') : s === 'cancel' ? tr('to be cancelled') : s === 'cancelled' ? tr('cancelled') : s === 'off' ? tr('dropped') : tr('free'); }
	/** One change to one slot, logged. */
	function act(promise, action, r) { return guard(promise.then(function () { return logAdd(action, slotInfo(r)); }).then(loadSlots)); }
	// ---------- follow-ups, chains of appointments, overbooking ----------
	/** Free slots of the practitioners between two dates, read from the calendar. */
	function loadFree(ps, from, to) {
		var all = [], chain = Promise.resolve();
		checkRange(from, to);
		ps.forEach(function (p) { chain = chain.then(function () { return loadEvents(p, from, to, false); }).then(function (ev) { all = all.concat(mySlots(ev, p)); }); });
		return chain.then(function () { return all; });
	}
	function personFrom(r) { return { state: 'booked', person: r.person || '', firstName: r.firstName || '', phone: r.phone || '', email: r.email || '', sms: !!r.sms }; }
	/** A booked slot outside the pattern, for an appointment that has to happen although nothing is free (overbooking). */
	function overbook(p, t, date, time, who, extra, batch) {
		var min = C.toMin(time), uid = 'vp-' + rnd(10), y = C.parseYmd(date).y;
		var ev = Object.assign({ uid: uid, kind: 'slot', typeCode: t.code, paid: !!t.paid, colorHex: typeColor(t, p.id), practId: p.id, batch: batch || '',
			start: C.zonedToUtc(date, min, tz()), end: C.zonedToUtc(date, min + (durOf(t, p.id) || 15), tz()), note: tr('Overbooked') }, personFrom(who), extra || {});
		return ensureCal(p, y, true).then(function (cal) { return D.createEvent(cal.href, uid, C.buildIcs(ev, S.cfg.settings.cancelPrefix)); }).then(function () { return uid; });
	}
	function openFollowUp(r) { S.slots.plan = { mode: 'follow', row: r, n: 4, unit: 'w', tol: 3, typeId: (typeByCode(r.typeCode) || {}).id || '', practId: r.practId, rows: null, obDate: '', obTime: '' }; render(); }
	function openChain(r) { var c = (S.cfg.chains || [])[0]; S.slots.plan = { mode: 'chain', row: r, chainId: c ? c.id : '', steps: null }; render(); }
	function followTarget(P) { var d = P.row.date; if (P.unit === 'm') { var x = C.parseYmd(d), m = x.m - 1 + (+P.n || 0); return C.ymd(x.y + Math.floor(m / 12), (m % 12 + 12) % 12 + 1, Math.min(x.d, 28)); } return C.addDays(d, (+P.n || 0) * (P.unit === 'w' ? 7 : 1)); }
	function searchFollowUp() {
		var P = S.slots.plan, t = C.byId(S.cfg.types, P.typeId), target = followTarget(P), tol = Math.max(0, +P.tol || 0), ps = P.practId ? [pract(P.practId)] : S.cfg.practitioners;
		if (!t) { note(tr('Please choose an appointment type.'), 'error'); return Promise.resolve(); }
		P.target = target; P.obDate = P.obDate || target;
		return loadFree(ps.filter(Boolean), C.addDays(target, -tol), C.addDays(target, tol)).then(function (all) {
			P.rows = C.slotsNear(target, tol, t.code, P.practId ? [P.practId] : [], all, nowMs()); render();
		});
	}
	function bookFollowUp(s) {
		var P = S.slots.plan, r = P.row;
		if (!root.confirm(tr('Book {name} for {date} at {time}?', { name: C.fullName(r), date: fmtDate(s.date), time: C.fromMin(s.startMin) }))) { return Promise.resolve(); }
		return putSlot(s, Object.assign(personFrom(r), { note: '' })).then(function () { return logAdd('followUp', slotInfo(s)); })
			.then(function () { S.slots.plan = null; note(tr('{name} is booked for {date} at {time}.', { name: C.fullName(r), date: fmtDate(s.date), time: C.fromMin(s.startMin) }), 'ok'); return loadSlots(); });
	}
	function overbookFollowUp() {
		var P = S.slots.plan, r = P.row, t = C.byId(S.cfg.types, P.typeId), p = pract(P.practId || r.practId);
		if (!t || !p || !C.isDate(P.obDate) || !/^\d{1,2}:\d{2}$/.test(P.obTime || '')) { note(tr('Please enter a date and a time.'), 'error'); return Promise.resolve(); }
		if (!root.confirm(tr('Overbook: add an appointment for {name} on {date} at {time} outside the free slots?', { name: C.fullName(r), date: fmtDate(P.obDate), time: P.obTime }))) { return Promise.resolve(); }
		return overbook(p, t, P.obDate, P.obTime, r).then(function () { return logAdd('overbook', { code: t.code, date: fmtDate(P.obDate), time: P.obTime, name: p.name }); })
			.then(function () { S.slots.plan = null; note(tr('{name} is booked for {date} at {time}.', { name: C.fullName(r), date: fmtDate(P.obDate), time: P.obTime }), 'ok'); return loadSlots(); });
	}
	function followToWaitlist() {
		var P = S.slots.plan, r = P.row, t = C.byId(S.cfg.types, P.typeId), tol = Math.max(0, +P.tol || 0);
		var w = { uid: 'vpw-' + rnd(8), status: 'wait', practId: P.practId || '', typeCode: t.code, from: C.addDays(P.target, -tol) > today() ? C.addDays(P.target, -tol) : today(), to: C.addDays(P.target, tol), urgent: false, created: new Date(nowMs()),
			person: r.person || '', firstName: r.firstName || '', phone: r.phone || '', email: r.email || '', note: tr('Follow-up of {date}', { date: fmtDate(r.date) }), viaMail: false, viaSms: false, declined: [], by: S.uid || '' };
		return findDuplicate(w).then(function (d) {
			if (d) { note(dupText(d), 'error'); return; }
			return waitList(true).then(function (list) { return D.createEvent(list.href, w.uid, C.buildTodo(w, new Date(nowMs()))); })
				.then(function () { return logAdd('waitAdd', { code: t.code, name: waitName(w.practId) }); }).then(function () { S.slots.plan = null; note(tr('Added to the waiting list.'), 'ok'); render(); });
		});
	}
	/** Proposal for a chain from a booked first appointment: for each further step the free slot nearest to its target; a changed choice moves the targets after it. */
	function planChain() {
		var P = S.slots.plan, c = C.byId(S.cfg.chains || [], P.chainId), r = P.row, p = pract(r.practId);
		if (!c || c.steps.length < 2) { note(tr('Choose a chain with at least two steps.'), 'error'); return Promise.resolve(); }
		var span = 0; c.steps.slice(1).forEach(function (st) { span += (+st.afterDays || 0) + (+st.toleranceDays || 0); });
		return loadFree([p], r.date, C.addDays(r.date, span + 7)).then(function (all) {
			P.all = all; P.steps = c.steps.slice(1).map(function (st) { return { st: st, pick: '' }; }); proposeChain(0); render();
		});
	}
	function proposeChain(from) {
		var P = S.slots.plan, prev = P.row.date, taken = {};
		P.steps.forEach(function (x, i) {
			var t = C.byId(S.cfg.types, x.st.typeId); x.type = t; x.target = C.chainTarget(prev, x.st);
			x.cands = t ? C.slotsNear(x.target, +x.st.toleranceDays || 0, t.code, [P.row.practId], P.all, nowMs()).filter(function (s) { return !taken[s.uid] || s.uid === x.pick; }).slice(0, 12) : [];
			if (i >= from && x.pick !== 'over' && x.pick !== 'skip') { x.pick = x.cands.length ? x.cands[0].uid : 'over'; }
			if (x.pick === 'over') { x.obDate = x.obDate && i < from ? x.obDate : x.target; x.obTime = x.obTime || ''; }
			var s = x.cands.filter(function (c) { return c.uid === x.pick; })[0]; if (s) { taken[s.uid] = 1; }
			prev = s ? s.date : x.pick === 'over' ? x.obDate : x.target;
		});
	}
	function bookChain() {
		var P = S.slots.plan, r = P.row, p = pract(r.practId), c = C.byId(S.cfg.chains || [], P.chainId), id = 'k-' + rnd(8), batch = rnd(6), filled = [], created = [];
		var todo = P.steps.map(function (x, i) { return { x: x, step: i + 2, s: x.cands.filter(function (c2) { return c2.uid === x.pick; })[0] }; }).filter(function (o) { return o.s || o.x.pick === 'over'; });
		var bad = todo.filter(function (o) { return !o.s && (!o.x.type || !C.isDate(o.x.obDate) || !/^\d{1,2}:\d{2}$/.test(o.x.obTime || '')); });
		if (bad.length) { note(tr('Please enter a date and a time for every appointment to overbook.'), 'error'); return Promise.resolve(); }
		if (!todo.length) { note(tr('Nothing to book.'), 'info'); return Promise.resolve(); }
		if (!root.confirm(tr('Book {n} appointments of "{chain}" for {name}?', { n: todo.length, chain: c.name, name: C.fullName(r) }))) { return Promise.resolve(); }
		var last = r.date; todo.forEach(function (o) { var d = o.s ? o.s.date : o.x.obDate; if (d > last) { last = d; } });
		var jobs = [function () { return putSlot(r, { chain: id, step: 1 }); }].concat(todo.map(function (o) {
			return function () {
				if (o.s) { filled.push(o.s.uid); return putSlot(o.s, Object.assign(personFrom(r), { note: '', chain: id, step: o.step })); }
				return overbook(p, o.x.type, o.x.obDate, o.x.obTime, r, { chain: id, step: o.step }, batch).then(function (uid) { created.push(uid); });
			};
		}));
		return runJobs(jobs, tr('Booking the chain')).then(function () {
			return logAdd('chainBook', { n: todo.length, chain: c.name, name: p.name, date: fmtDate(r.date) }, { practId: p.id, from: r.date, to: last, batch: batch, filled: filled, created: created, unchain: [r.uid] });
		}).then(function () { S.slots.plan = null; note(tr('{n} appointments of "{chain}" are booked.', { n: todo.length, chain: c.name }), 'ok'); return loadSlots(); });
	}
	function planCard() {
		var P = S.slots.plan, r = P.row, kids = [el('h3', {}, P.mode === 'chain' ? tr('Plan a chain for {name}', { name: C.fullName(r) }) : tr('Follow-up for {name}', { name: C.fullName(r) })),
			el('p', { class: 'vp-hint' }, tr('From the appointment on {date} at {time}.', { date: fmtDate(r.date), time: C.fromMin(r.startMin) }))];
		var obRow = function (o, onDate, onTime) { return el('span', { class: 'vp-row' }, [input('date', o.obDate || '', onDate, { 'aria-label': tr('Date') }), input('time', o.obTime || '', onTime, { 'aria-label': tr('Time') })]); };
		if (P.mode === 'follow') {
			var p = pract(r.practId);
			kids.push(el('div', { class: 'vp-row' }, [
				field(tr('In'), input('number', String(P.n), function (v) { P.n = Math.max(1, parseInt(v, 10) || 1); }, { min: '1', size: '4' })),
				field(tr('Unit'), select([['d', tr('days')], ['w', tr('weeks')], ['m', tr('months')]], P.unit, function (v) { P.unit = v; })),
				field(tr('± days'), input('number', String(P.tol), function (v) { P.tol = Math.max(0, parseInt(v, 10) || 0); }, { min: '0', size: '4' })),
				field(tr('Appointment type'), select(typeChoices(p, P.typeId, function (t) { return t.code + ' – ' + t.name; }), P.typeId, function (v) { P.typeId = v; })),
				field(tr('Practitioner'), select(S.cfg.practitioners.map(function (x) { return [x.id, x.name]; }).concat([['', tr('Any practitioner')]]), P.practId, function (v) { P.practId = v; })),
				button(tr('Search'), function () { guard(searchFollowUp()); }, 'primary')]));
			if (P.rows) {
				if (P.rows.length) {
					kids.push(el('table', { class: 'vp-table vp-cards', id: 'vp-follow' }, [el('thead', {}, el('tr', {}, [tr('Date'), tr('Time'), tr('Practitioner'), ''].map(function (h) { return el('th', {}, h); }))),
						el('tbody', {}, P.rows.slice(0, 20).map(function (s) { return el('tr', {}, [el('td', {}, fmtDate(s.date)), el('td', {}, C.fromMin(s.startMin)), el('td', { class: 'vp-c-wide' }, waitName(s.practId)), el('td', { class: 'vp-actions' }, button(tr('Book'), function () { guard(bookFollowUp(s)); }, 'primary'))]); }))]));
				} else { kids.push(el('p', { class: 'vp-hint' }, tr('No free slot around {date}.', { date: fmtDate(P.target) }))); }
				kids.push(el('div', { class: 'vp-row' }, [button(tr('Put on the waiting list'), function () { guard(followToWaitlist()); }), el('span', { class: 'vp-label' }, tr('or overbook:')),
					obRow(P, function (v) { P.obDate = v; }, function (v) { P.obTime = v; }), button(tr('Overbook'), function () { guard(overbookFollowUp()); })]));
			}
		} else {
			var cs = S.cfg.chains || [];
			if (!cs.length) { kids.push(el('p', { class: 'vp-hint' }, tr('No chain is set up. Set up chains in the Appointment types tab.'))); }
			else {
				kids.push(el('div', { class: 'vp-row' }, [field(tr('Chain'), select(cs.map(function (c) { return [c.id, c.name || '…']; }), P.chainId, function (v) { P.chainId = v; P.steps = null; render(); })), button(tr('Plan'), function () { guard(planChain()); }, 'primary')]));
				if (P.steps) {
					kids.push(el('table', { class: 'vp-table vp-cards', id: 'vp-chain' }, [el('thead', {}, el('tr', {}, [tr('Step'), tr('Type'), tr('Target'), tr('Appointment')].map(function (h) { return el('th', {}, h); }))),
						el('tbody', {}, P.steps.map(function (x, i) {
							var opts = x.cands.map(function (s) { return [s.uid, fmtDate(s.date) + ' ' + C.fromMin(s.startMin)]; }).concat([['over', tr('Overbook …')], ['skip', tr('Leave out')]]);
							return el('tr', {}, [el('td', {}, String(i + 2)), el('td', {}, x.type ? badge(x.type.code, typeColor(x.type, P.row.practId)) : '?'),
								el('td', { 'data-label': tr('Target') }, fmtDate(x.target) + (+x.st.toleranceDays ? ' ±' + x.st.toleranceDays : '')),
								el('td', { class: 'vp-c-wide' }, [select(opts, x.pick, function (v) { x.pick = v; proposeChain(i + 1); render(); }, { 'aria-label': tr('Appointment') + ' ' + (i + 2) }),
									x.pick === 'over' ? obRow(x, function (v) { x.obDate = v; proposeChain(i + 1); }, function (v) { x.obTime = v; }) : null,
									!x.cands.length ? el('div', { class: 'vp-hint' }, tr('No free slot within the tolerance.')) : null])]);
						}))]));
					kids.push(el('div', { class: 'vp-row' }, [button(tr('Book all'), function () { guard(bookChain()); }, 'primary')]));
				}
			}
		}
		kids.push(el('div', { class: 'vp-row vp-end' }, [button(tr('Close'), function () { S.slots.plan = null; render(); })]));
		return el('div', { class: 'vp-card', id: 'vp-plan-card' }, kids);
	}
	// ---------- delays ----------
	function delayOf(practId, date) { return (S.cfg.delays || []).filter(function (d) { return d.practitionerId === practId && d.date === date; })[0] || null; }
	/** A delay of a practitioner today, kept in the planning data for services that tell the patients; 0 lifts it. Older days are dropped. */
	function setDelay(p, minutes) {
		var d0 = today(); S.cfg.delays = (S.cfg.delays || []).filter(function (d) { return d.date >= d0 && !(d.practitionerId === p.id && d.date === d0); });
		if (minutes > 0) { S.cfg.delays.push({ practitionerId: p.id, date: d0, minutes: minutes, since: new Date(nowMs()).toISOString() }); }
		return save(true).then(function () { return logAdd('delay', { name: p.name, n: minutes }); })
			.then(function () { note(minutes > 0 ? tr('Delay of {n} minutes for {name} saved. Patients are told from {from} minutes on.', { n: minutes, name: p.name, from: S.cfg.settings.delayNoticeFrom }) : tr('Delay for {name} lifted.', { name: p.name }), 'ok'); render(); });
	}
	function delayCard() {
		var d0 = today(), on = S.cfg.practitioners.filter(function (p) { return delayOf(p.id, d0); });
		var head = el('div', { class: 'vp-row vp-row-mid' }, [el('strong', {}, tr('Delay today')),
			on.length ? on.map(function (p) { return el('span', { class: 'vp-warn' }, p.name + ' +' + delayOf(p.id, d0).minutes + ' min'); }) : el('span', { class: 'vp-hint' }, tr('everyone on time')),
			button(S.slots.delayOpen ? tr('Close') : tr('Report a delay'), function () { S.slots.delayOpen = !S.slots.delayOpen; render(); })]);
		if (!S.slots.delayOpen) { return el('div', { class: 'vp-card', id: 'vp-delay' }, [head]); }
		return el('div', { class: 'vp-card', id: 'vp-delay' }, [head,
			el('div', { class: 'vp-row' }, S.cfg.practitioners.map(function (p) {
				var cur = delayOf(p.id, d0), mins = cur ? cur.minutes : 0, opts = [0, 15, 30, 45, 60, 90, 120]; if (opts.indexOf(mins) < 0) { opts.push(mins); }
				return field(p.name, select(opts.map(function (m) { return [String(m), m ? tr('{n} minutes', { n: m }) : tr('on time')]; }), String(mins), function (v) { guard(setDelay(p, +v)); }, { class: mins ? 'vp-delay-on' : '' }));
			}))]);
	}
	function tabSlots() {
		var F = S.slots, ps = S.cfg.practitioners;
		if (!ps.length) { return el('div', { class: 'vp-card' }, el('p', {}, tr('Add a practitioner first.'))); }
		if (!pract(F.practId)) { F.practId = ps[0].id; }
		var typeOpts = [['', tr('All types')]].concat(S.cfg.types.map(function (t) { return [t.code, t.code + ' \u2013 ' + t.name]; }));
		var kids = [el('div', { class: 'vp-row' }, [
			field(tr('Practitioner'), select(ps.map(function (x) { return [x.id, x.name]; }), F.practId, function (v) { F.practId = v; F.rows = null; render(); })),
			field(tr('From'), input('date', F.from, function (v) { F.from = v; })), field(tr('To'), input('date', F.to, function (v) { F.to = v; })),
			button(tr('Show slots'), function () { guard(loadSlots()); }, 'primary')])];
		if (!F.rows) { kids.push(el('p', { class: 'vp-hint' }, tr('Choose a period and show the slots. You can then book, release or change them.'))); return [delayCard(), el('div', { class: 'vp-card' }, kids)]; }
		kids.push(el('div', { class: 'vp-row' }, [
			field(tr('Type'), select(typeOpts, F.type, function (v) { F.type = v; render(); })),
			field(tr('State'), select([['', tr('All states')], ['free', tr('free')], ['booked', tr('booked')], ['cancel', tr('to be cancelled')], ['cancelled', tr('cancelled')], ['off', tr('dropped')]], F.state, function (v) { F.state = v; render(); })),
			field(tr('Weekday'), select([['', tr('All weekdays')]].concat([1, 2, 3, 4, 5, 6, 7].map(function (d) { return [String(d), weekdayName(d)]; })), F.weekday, function (v) { F.weekday = v; render(); }))]));
		var rows = visibleRows(), allFree = rows.filter(function (r) { return r.state === 'free'; }), free = allFree.filter(removable), next = free[0];
		kids.push(el('p', { class: 'vp-hint' }, tr('{n} slots shown, {free} of them free.', { n: rows.length, free: allFree.length }) + (next ? ' ' + tr('Next free slot: {date}, {time}.', { date: fmtDate(next.date), time: C.fromMin(next.startMin) }) : '')
			+ (allFree.length !== free.length ? ' ' + tr('{n} free slots lie in the past. Past slots are never changed in bulk or removed.', { n: allFree.length - free.length }) : '')));
		var toWait = rows.filter(function (r) { return (r.state === 'cancel' || r.state === 'cancelled') && (r.person || r.firstName); });
		if (toWait.length > 1) {
			kids.push(el('div', { class: 'vp-row' }, [el('span', { class: 'vp-hint' }, tr('{n} patients shown whose appointment the practice cancels.', { n: toWait.length })),
				button(tr('Put all of them on the waiting list'), function () { guard(slotsToWaitlist(toWait)); })]));
		}
		if (free.length) {
			var bulkTypes = typesOf(pract(F.practId)); if (!C.byId(bulkTypes, F.bulkType)) { F.bulkType = bulkTypes.length ? bulkTypes[0].id : ''; }
			kids.push(el('div', { class: 'vp-row vp-bulk' }, [
				field(tr('Change the free slots shown to'), select(bulkTypes.map(function (t) { return [t.id, t.code + ' \u2013 ' + t.name + ' (' + durOf(t, F.practId) + ' min)']; }), F.bulkType, function (v) { F.bulkType = v; })),
				button(tr('Change {n} free slots', { n: free.length }), function () { guard(bulkChange(free)); }),
				button(tr('Delete {n} free slots', { n: free.length }), function () { if (root.confirm(tr('Delete {n} free slots from the calendar?', { n: free.length }))) { guard(bulkDelete(free)); } })]));
		}
		// clean up: slots that do not take place, handled in bulk; future slots only
		var offRows = rows.filter(function (r) { return r.state === 'off' && removable(r); }), doneRows = rows.filter(function (r) { return r.state === 'cancelled' && removable(r); });
		if (offRows.length || doneRows.length) {
			kids.push(el('div', { class: 'vp-row vp-bulk vp-cleanup', id: 'vp-cleanup' }, [el('strong', {}, tr('Clean up:')),
				offRows.length ? button(tr('Make {n} dropped slots free again', { n: offRows.length }), function () { if (root.confirm(tr('Make {n} dropped slots free again? They can be booked again.', { n: offRows.length }))) { guard(bulkRestore(offRows)); } }) : null,
				offRows.length ? button(tr('Delete {n} dropped slots', { n: offRows.length }), function () { if (root.confirm(tr('Delete {n} dropped slots from the calendar? You can undo this in the log.', { n: offRows.length }))) { guard(bulkPurge(offRows)); } }) : null,
				doneRows.length ? button(tr('Delete {n} cancelled slots', { n: doneRows.length }), function () { if (root.confirm(tr('Delete {n} cancelled slots with their names from the calendar? This cannot be undone.', { n: doneRows.length }))) { guard(bulkPurgeDone(doneRows)); } }) : null,
				el('span', { class: 'vp-hint' }, tr('This applies to the slots shown. Choose the period and the state above to narrow it down.'))]));
		}
		var lastDate = '', body = [];
		rows.forEach(function (r) {
			if (r.date !== lastDate) { lastDate = r.date; body.push(el('tr', { class: 'vp-dayrow' }, el('td', { colspan: '5' }, fmtDate(r.date)))); }
			var acts = [];
			if (r.state === 'free') { if (removable(r)) { acts.push(button(tr('Book'), function () { openBooking(r); }, 'primary')); } if (removable(r)) { acts.push(button(tr('Delete'), function () { act(D.deleteEvent(r.href, r.etag), 'deleteSlot', r); })); } } else if (r.state === 'off') {
				acts.push(button(tr('Make free again'), function () { act(putSlot(r, FREE), 'restoreSlot', r); }));
			} else {
				acts.push(button(tr('Edit'), function () { openBooking(r); }));
				acts.push(button(tr('Release'), function () { if (root.confirm(tr('Remove {name} from this slot?', { name: C.fullName(r) }))) { act(putSlot(r, FREE), 'release', r); } }));
				if (r.state === 'booked' && removable(r)) { acts.push(button(tr('Follow-up'), function () { openFollowUp(r); })); if ((S.cfg.chains || []).length) { acts.push(button(tr('Plan a chain'), function () { openChain(r); })); } }
				if (r.state === 'booked') { acts.push(button(tr('Mark for cancellation'), function () { act(putSlot(r, { state: 'cancel' }), 'markCancel', r); })); }
				if (r.state === 'cancel') { acts.push(button(tr('Undo cancellation mark'), function () { act(putSlot(r, { state: 'booked' }), 'unmarkCancel', r); })); acts.push(button(tr('Cancellation done'), function () { act(putSlot(r, { state: 'cancelled', reason: doneReason(r) }), 'cancelDone', r); })); }
				if ((r.state === 'cancel' || r.state === 'cancelled') && (r.person || r.firstName)) { acts.push(button(tr('Put on the waiting list'), function () { guard(slotsToWaitlist([r])); })); }
			}
			var wi = waitInfo(r); acts = wi.acts.concat(acts);
			var t = typeByCode(r.typeCode), contact = [r.email, r.phone].filter(Boolean).join(' \u00B7 ');
			body.push(el('tr', { class: 'vp-state-' + r.state }, [el('td', {}, C.fromMin(r.startMin) + '\u2013' + C.fromMin(r.endMin)), el('td', {}, badge(r.typeCode, r.colorHex || (t && t.color))),
				el('td', {}, stateLabel(r.state)), el('td', { class: 'vp-c-wide' }, [!C.hasPerson(r.state) ? [r.reason ? el('div', { class: 'vp-hint' }, r.reason) : '', r.state === 'free' && r.freedBy ? el('div', { class: 'vp-hint' }, tr('Given back: {who}', { who: r.freedBy })) : null] : [C.fullName(r), r.sms ? [' ', el('span', { class: 'vp-sms' }, tr('SMS'))] : null, contact ? el('div', { class: 'vp-hint' }, contact) : el('div', { class: 'vp-warn' }, tr('no contact details')), r.note ? el('div', { class: expired(r) ? 'vp-warn' : 'vp-hint' }, expired(r) ? r.note + ' \u00B7 ' + tr('reservation expired') : r.note) : null, r.reason ? el('div', { class: 'vp-hint' }, r.reason) : null], wi.hint]), el('td', { class: 'vp-actions' }, acts)]));
		});
		kids.push(el('table', { class: 'vp-table vp-cards' }, [el('thead', {}, el('tr', {}, [tr('Time'), tr('Type'), tr('State'), tr('Person'), ''].map(function (h) { return el('th', {}, h); }))), el('tbody', {}, body)]));
		return [delayCard(), F.plan ? planCard() : null, el('div', { class: 'vp-card' }, kids)];
	}
	/** Change free slots to another type. Slots of another length are cut anew within each run of adjoining slots. */
	function bulkChange(free) {
		var F = S.slots, p = pract(F.practId), t = C.byId(S.cfg.types, F.bulkType); if (!t) { return Promise.resolve(); }
		var dur = durOf(t, p.id), same = free.filter(function (r) { return r.endMin - r.startMin === dur && r.typeCode !== t.code; }), diff = free.filter(function (r) { return r.endMin - r.startMin !== dur; });
		if (!same.length && !diff.length) { note(tr('Nothing to change.'), 'info'); return Promise.resolve(); }
		var fresh = C.regroup(diff, dur), msg = tr('Change {n} free slots to {code}?', { n: same.length + diff.length, code: t.code });
		if (diff.length) { msg += ' ' + tr('{d} slots of another length become {m} slots of {min} minutes. Time that does not fill a whole slot stays empty.', { d: diff.length, m: fresh.length, min: dur }); }
		if (!root.confirm(msg)) { return Promise.resolve(); }
		var batch = rnd(6), calOf = {}; diff.forEach(function (r) { calOf[C.parseYmd(r.date).y] = r.cal; });
		var jobs = same.map(function (r) { return function () { return putSlot(r, { typeCode: t.code, colorHex: typeColor(t, p.id), paid: !!t.paid }); }; })
			.concat(diff.map(function (r) { return function () { return D.deleteEvent(r.href, r.etag); }; }));
		return runJobs(jobs, tr('Changing')).then(function () {
			var make = fresh.map(function (s) { return createJob(p, calOf, { d: s.date, s: s.startMin, e: s.endMin, c: t.code, h: typeColor(t, p.id), f: t.paid ? 1 : 0 }, batch); });
			return make.length ? runJobs(make, tr('Writing calendar entries')) : null;
		}).then(function () {
			return logAdd('bulkChange', { n: same.length + diff.length, name: p.name, code: t.code },
				{ practId: p.id, from: F.from, to: F.to, batch: batch, removed: diff.map(compact), items: same.map(function (r) { return { u: r.uid, c: r.typeCode, h: r.colorHex, f: r.paid ? 1 : 0 }; }) });
		}).then(loadSlots);
	}
	function bulkDelete(free) {
		var F = S.slots, p = pract(F.practId);
		return runJobs(free.map(function (r) { return function () { return D.deleteEvent(r.href, r.etag); }; }), tr('Deleting'))
			.then(function () { return logAdd('bulkDelete', { n: free.length, name: p.name }, { practId: p.id, from: F.from, to: F.to, removed: free.map(compact) }); }).then(loadSlots);
	}
	/** Clean up: dropped slots of the period become free again, in one logged step that can be undone. */
	function bulkRestore(rows) {
		var F = S.slots, p = pract(F.practId);
		return runJobs(rows.map(function (r) { return function () { return putSlot(r, FREE); }; }), tr('Writing calendar entries'))
			.then(function () { return logAdd('bulkRestore', { n: rows.length, name: p.name }, { practId: p.id, from: F.from, to: F.to, reoff: rows.map(function (r) { return { u: r.uid, rs: r.reason || '', or: r.offRef || '' }; }) }); }).then(loadSlots);
	}
	/** Clean up: remove dropped slots of the period from the calendar for good. Undo puts them back as dropped. */
	function bulkPurge(rows) {
		var F = S.slots, p = pract(F.practId);
		return runJobs(rows.map(function (r) { return function () { return D.deleteEvent(r.href, r.etag); }; }), tr('Deleting'))
			.then(function () { return logAdd('purgeDropped', { n: rows.length, name: p.name }, { practId: p.id, from: F.from, to: F.to, removed: rows.map(function (r) { return Object.assign(compact(r), { st: 'off', rs: r.reason || '', or: r.offRef || '' }); }) }); }).then(loadSlots);
	}
	/**
	 * Clean up: remove slots whose cancellation is done. They carry a person, and personal data is not copied into the log,
	 * so this is logged without undo data.
	 */
	function bulkPurgeDone(rows) {
		var F = S.slots, p = pract(F.practId);
		return runJobs(rows.map(function (r) { return function () { return D.deleteEvent(r.href, r.etag); }; }), tr('Deleting'))
			.then(function () { return logAdd('purgeCancelled', { n: rows.length, name: p.name, from: fmtDate(F.from), to: fmtDate(F.to) }); }).then(loadSlots);
	}
	/** Open the slot dialog. full: also offer type, times and removal (used by the calendar week view). after: what to reload. */
	function openBooking(r, full, after) {
		// the past is over: a free slot that has begun can no longer be booked
		if (r.state === 'free' && !removable(r)) { note(tr('This slot lies in the past and cannot be booked.'), 'error'); render(); return; }
		var t = typeByCode(r.typeCode);
		S.modal = { row: r, full: !!full, after: after || loadSlots, person: r.person || '', firstName: r.firstName || '', email: r.email || '', phone: r.phone || '', sms: !!r.sms, note: r.note || '',
			typeId: t ? t.id : '', start: C.fromMin(r.startMin), end: C.fromMin(r.endMin) };
		render();
	}
	/**
	 * Open the slot a calendar entry links to (#slot=practitioner/date/UID): the slots tab for that day and the dialog of the slot.
	 * When the slot was moved to another day in the Calendar app, it is looked up in the whole year.
	 */
	function openFromLink() {
		var L = C.parseSlotLink(root.location && root.location.hash), p = L ? pract(L.practId) : null, F = S.slots;
		if (!L) { return Promise.resolve(); }
		function notFound() { note(tr('The slot from the link was not found. It may have been deleted.'), 'error'); render(); }
		if (!p) { notFound(); return Promise.resolve(); }
		function find() { return (F.rows || []).filter(function (r) { return r.uid === L.uid; })[0]; }
		function show(r) {
			if (r.state === 'off') { note(tr('This slot is dropped and cannot be booked.'), 'error'); render(); return; }
			openBooking(r); if (S.modal) { S.modal.fromLink = true; render(); }
		}
		function day(d) { S.tab = 'slots'; S.modal = null; F.practId = p.id; F.from = d; F.to = d; F.type = ''; F.state = ''; F.weekday = ''; return loadSlots(); }
		return day(L.date).then(function () {
			var r = find(); if (r) { show(r); return; }
			var y = C.parseYmd(L.date).y;
			return loadEvents(p, y + '-01-01', y + '-12-31', false).then(function (events) {
				var o = mySlots(events, p).filter(function (e) { return e.uid === L.uid; })[0];
				if (!o) { notFound(); return; }
				return day(o.date).then(function () { var r2 = find(); if (r2) { show(r2); } else { notFound(); } });
			});
		});
	}
	/** Other booked slots that need the same one-off resource at the same time, as "practitioner time" texts; across all practitioners. */
	function resourceClashes(r, ch, res) {
		var start = ch.start || r.start, end = ch.end || r.end, out = [], chain = Promise.resolve();
		S.cfg.practitioners.forEach(function (p) {
			chain = chain.then(function () { return loadEvents(p, r.date, r.date, false).catch(function () { return []; }); }).then(function (events) {
				mySlots(events, p).forEach(function (x) {
					var xt = typeByCode(x.typeCode);
					if (x.uid !== r.uid && C.hasPerson(x.state) && x.state !== 'cancelled' && xt && xt.resource && xt.resource.toLowerCase() === res.toLowerCase() && x.start < end && start < x.end) {
						out.push(p.name + ' ' + C.fromMin(x.startMin) + '\u2013' + C.fromMin(x.endMin));
					}
				});
			});
		});
		return chain.then(function () { return out; });
	}
	function modal() {
		var M = S.modal; if (!M) { return null; }
		var r = M.row;
		function close() { S.modal = null; render(); }
		function finish(promise, action) { guard(promise.then(function () { S.modal = null; return logAdd(action, slotInfo(r)); }).then(M.after)); }
		var kids = [el('h3', {}, M.full ? tr('Edit slot') : tr('Book slot')), el('p', { class: 'vp-hint' }, fmtDate(r.date) + ', ' + C.fromMin(r.startMin) + '\u2013' + C.fromMin(r.endMin) + ' \u00B7 ' + r.typeCode + ' \u00B7 ' + stateLabel(r.state))];
		// booking a free slot from the list: another free slot of the same day can be chosen right here, the entries typed so far stay
		var alts = !M.full && r.state === 'free' ? (S.slots.rows || []).filter(function (x) { return x.date === r.date && x.practId === r.practId && x.state === 'free' && removable(x); }) : [];
		if (alts.length > 1) {
			kids.push(field(tr('Free slots on this day'), select(alts.map(function (x) { return [x.uid, C.fromMin(x.startMin) + '\u2013' + C.fromMin(x.endMin) + ' \u00B7 ' + x.typeCode]; }), r.uid, function (v) {
				var n = alts.filter(function (x) { return x.uid === v; })[0]; if (n) { M.row = n; render(); }
			}, { id: 'vp-pick-slot' }), 'vp-wide'));
		}
		if (M.full) {
			kids.push(el('div', { class: 'vp-row' }, [
				field(tr('Appointment type'), select(typeChoices(pract(r.practId), M.typeId, function (t) { return t.code + ' \u2013 ' + t.name; }), M.typeId, function (v) { M.typeId = v; }, { id: 'vp-edit-type' })),
				field(tr('From'), input('time', M.start, function (v) { M.start = v; }, { id: 'vp-edit-from' })), field(tr('To'), input('time', M.end, function (v) { M.end = v; }, { id: 'vp-edit-to' }))]));
		}
		kids.push(field(tr('Name') + ' *', input('text', M.person, function (v) { M.person = v; }, { id: 'vp-person', autocomplete: 'off' }), 'vp-wide'),
			field(tr('First name') + ' *', input('text', M.firstName, function (v) { M.firstName = v; }, { id: 'vp-first', autocomplete: 'off' }), 'vp-wide'),
			field(tr('Email (optional)'), input('email', M.email, function (v) { M.email = v; }, { autocomplete: 'off' }), 'vp-wide'),
			field(tr('Phone') + ' *', input('tel', M.phone, function (v) { M.phone = v; }, { id: 'vp-phone', autocomplete: 'off' }), 'vp-wide'),
			el('label', { class: 'vp-check' }, [input('checkbox', M.sms, function (v) { M.sms = v; }), tr('SMS reminder')]),
			field(tr('Remark (optional)'), input('text', M.note, function (v) { M.note = v; }, { id: 'vp-edit-note', autocomplete: 'off' }), 'vp-wide'),
			el('p', { class: 'vp-hint' }, tr('* Required to book')));
		var extra = [];
		// opened from the link in a calendar entry: a way back to the calendar
		if (M.fromLink) { var OC = root.OC || {}; extra.push(el('a', { class: 'vp-back', href: (typeof OC.generateUrl === 'function' ? OC.generateUrl('/apps/calendar/') : '/index.php/apps/calendar/') + 'timeGridWeek/' + r.date }, '\u2190 ' + tr('Back to the calendar'))); }
		if (M.full) {
			if (r.state === 'free' && removable(r)) { extra.push(button(tr('Delete'), function () { finish(D.deleteEvent(r.href, r.etag), 'deleteSlot'); })); }
			if (r.state === 'booked') { extra.push(button(tr('Mark for cancellation'), function () { finish(putSlot(r, { state: 'cancel' }), 'markCancel'); })); }
			if (r.state === 'cancel') { extra.push(button(tr('Undo cancellation mark'), function () { finish(putSlot(r, { state: 'booked' }), 'unmarkCancel'); })); }
		}
		kids.push(el('div', { class: 'vp-row vp-end' }, [extra, button(tr('Cancel'), close), button(tr('Save'), function () {
			var name = M.person.trim(), first = M.firstName.trim(), has = !!(name || first), ch = {};
			if (M.sms && !M.phone.trim()) { note(tr('An SMS reminder needs a phone number.'), 'error'); return; }
			// required to book: name, first name, phone; leaving all empty releases the slot
			if (!M.full || has) {
				var miss = [[name, tr('Name')], [first, tr('First name')], [M.phone.trim(), tr('Phone')]].filter(function (f) { return !f[0]; }).map(function (f) { return f[1]; });
				if (miss.length) { note(tr('Please fill in: {fields}.', { fields: miss.join(', ') }), 'error'); return; }
			}
			if (M.full) {
				var t = C.byId(S.cfg.types, M.typeId);
				if (t && t.code !== r.typeCode) { ch.typeCode = t.code; ch.colorHex = typeColor(t, r.practId); ch.paid = !!t.paid; }
				if (!/^\d\d:\d\d$/.test(M.start) || !/^\d\d:\d\d$/.test(M.end)) { note(tr('Please enter a start and an end time.'), 'error'); return; }
				var a = C.toMin(M.start), b = C.toMin(M.end);
				if (b <= a) { note(tr('The end time is before the start time.'), 'error'); return; }
				if (a !== r.startMin || b !== r.endMin) { ch.start = C.zonedToUtc(r.date, a, tz()); ch.end = C.zonedToUtc(r.date, b, tz()); ch.startMin = a; ch.endMin = b; }
			}
			var action;
			if (has) {
				Object.assign(ch, { state: r.state === 'cancel' || r.state === 'cancelled' ? r.state : 'booked', person: name, firstName: first, email: M.email.trim(), phone: M.phone.trim(), sms: !!M.sms, note: M.note.trim() });
				action = C.hasPerson(r.state) ? 'editBooking' : 'book';
			} else if (C.hasPerson(r.state)) {
				if (!root.confirm(tr('Remove {name} from this slot?', { name: C.fullName(r) }))) { return; }
				Object.assign(ch, FREE); action = 'release';
			} else { action = 'editSlot'; }
			function go() { finish(putSlot(r, ch), action); }
			var rt = typeByCode(ch.typeCode || r.typeCode), res = rt && rt.resource;
			if (!has || !res) { go(); return; }
			// a one-off resource (a device, a room) in use by another slot at the same time: warn, do not refuse
			guard(resourceClashes(r, ch, res).then(function (cl) {
				if (!cl.length || root.confirm(tr('"{res}" is already in use at that time: {list}. Book anyway?', { res: res, list: cl.join(', ') }))) { go(); }
			}));
		}, 'primary')]));
		return el('div', { class: 'vp-overlay', onclick: function (e) { if (e.target.classList.contains('vp-overlay')) { close(); } } }, el('div', { class: 'vp-dialog', role: 'dialog', 'aria-modal': 'true' }, kids));
	}

	// ---------- tab: vacation ----------
	function vacTargets(pid) { return pid ? [pract(pid)].filter(Boolean) : S.cfg.practitioners.slice(); }
	/** The vacation the form describes, validated. */
	function vacFromForm() {
		var V = S.vac; checkRange(V.from, V.to);
		var v = { practitionerId: V.practId, from: V.from, to: V.to, allDay: !!V.allDay };
		if (!v.allDay) {
			if (!/^\d\d:\d\d$/.test(V.fromTime) || !/^\d\d:\d\d$/.test(V.toTime)) { throw new Error(tr('Please enter a start and an end time.')); }
			v.fromMin = C.toMin(V.fromTime); v.toMin = C.toMin(V.toTime);
			if (v.from === v.to && v.toMin <= v.fromMin) { throw new Error(tr('The end time is before the start time.')); }
		}
		return v;
	}
	function vacTimes(v) { return fmtDate(v.from) + (v.allDay === false ? ' ' + C.fromMin(v.fromMin) : '') + ' \u2013 ' + fmtDate(v.to) + (v.allDay === false ? ' ' + C.fromMin(v.toMin) : ''); }
	function checkVacation() {
		var V = S.vac, targets = vacTargets(V.practId), free = [], booked = [], chain = Promise.resolve(), v; note('');
		return Promise.resolve().then(function () {
			v = vacFromForm(); if (!targets.length) { throw new Error(tr('Add a practitioner first.')); }
			progress(tr('Reading the calendar \u2026'));
			targets.forEach(function (p) {
				chain = chain.then(function () {
					return loadEvents(p, V.from, V.to, false).then(function (ev) {
						mySlots(ev, p).forEach(function (s) {
							var w = C.vacWindow(v, s.date); if (!w || !(s.startMin < w[1] && s.endMin > w[0]) || !removable(s)) { return; }
							s.practName = p.name; if (s.state === 'free') { free.push(s); } else if (s.state === 'booked' || s.state === 'cancel') { s.mark = s.state === 'booked'; booked.push(s); }
						});
					});
				});
			});
			return chain;
		}).then(function () { progress(''); V.check = { free: free, booked: booked, vac: v }; render(); });
	}
	function saveVacation() {
		var V = S.vac, ck = V.check, v = ck.vac, id = rnd(5), batch = rnd(6), label = V.label.trim() || (V.practId ? tr('Vacation') : tr('Closed')), prefix = S.cfg.settings.cancelPrefix;
		// nothing is deleted: free slots stay as dropped, booked ones are marked, both with the reason
		var reason = tr('{label} {period}, entered on {date} by {user}', { label: label, period: vacTimes(v), date: fmtDate(today()), user: S.uid || '?' });
		var jobs = ck.free.map(function (s) { return function () { return putSlot(s, { state: 'off', reason: reason, offRef: id }); }; }), marked = [];
		ck.booked.forEach(function (s) { if (s.mark && s.state === 'booked') { marked.push(s.uid); jobs.push(function () { return putSlot(s, { state: 'cancel', reason: reason, offRef: id }); }); } });
		var chain = Promise.resolve(), y1 = C.parseYmd(v.from).y, y2 = C.parseYmd(v.to).y, targets = vacTargets(V.practId);
		targets.forEach(function (p) {
			if (!v.allDay) {
				chain = chain.then(function () { return ensureCal(p, y1, true); }).then(function (cal) {
					var uid = 'vp-vac-' + rnd(8);
					jobs.push(function () { return D.createEvent(cal.href, uid, C.buildIcs({ uid: uid, kind: 'vacation', label: label + ' \u00B7 ' + p.name, practId: p.id, ref: id, batch: batch, start: C.zonedToUtc(v.from, v.fromMin, tz()), end: C.zonedToUtc(v.to, v.toMin, tz()) }, prefix)); });
				});
				return;
			}
			for (var y = y1; y <= y2; y++) {
				(function (y) {
					chain = chain.then(function () { return ensureCal(p, y, true); }).then(function (cal) {
						var a = v.from > y + '-01-01' ? v.from : y + '-01-01', b = v.to < y + '-12-31' ? v.to : y + '-12-31', uid = 'vp-vac-' + rnd(8);
						jobs.push(function () { return D.createEvent(cal.href, uid, C.buildIcs({ uid: uid, kind: 'vacation', label: label + ' \u00B7 ' + p.name, practId: p.id, ref: id, batch: batch, date: a, endDate: b }, prefix)); });
					});
				})(y);
			}
		});
		var saved = Object.assign({ id: id, label: label }, v);
		return chain.then(function () { return runJobs(jobs, tr('Writing calendar entries')); }).then(function () { S.cfg.vacations.push(saved); return save(true); }).then(function () {
			return logAdd('vacation', { name: V.practId ? pract(V.practId).name : tr('Everyone (closure)'), from: fmtDate(v.from), to: fmtDate(v.to), n: ck.free.length, m: marked.length },
				{ practIds: targets.map(function (p) { return p.id; }), from: v.from, to: v.to, batch: batch, vacId: id, marked: marked, offed: ck.free.map(function (s) { return s.uid; }) });
		}).then(function () { var n = ck.free.length; V.check = null; V.from = ''; V.to = ''; V.label = ''; render(); note(tr('Vacation saved. {n} free slots stay in the calendar as dropped.', { n: n }), 'ok'); });
	}
	function deleteVacation(v) {
		var chain = Promise.resolve(), jobs = [], p0 = pract(v.practitionerId), back = 0;
		vacTargets(v.practitionerId).forEach(function (p) { chain = chain.then(function () { return loadEvents(p, v.from, v.to, false).then(function (ev) { ev.forEach(function (e) {
			if (e.kind === 'vacation' && e.ref === v.id && removable(e)) { jobs.push(function () { return D.deleteEvent(e.href, e.etag); }); }
			// slots this vacation dropped or marked take place again
			if (e.kind === 'slot' && e.offRef === v.id && removable(e) && (e.state === 'off' || e.state === 'cancel')) { back++; jobs.push(function () { return putSlot(e, { state: e.state === 'off' ? 'free' : 'booked' }); }); }
		}); }); }); });
		return chain.then(function () { return jobs.length ? runJobs(jobs, tr('Deleting')) : null; }).then(function () { S.cfg.vacations = S.cfg.vacations.filter(function (x) { return x.id !== v.id; }); return save(true); })
			.then(function () { return logAdd('vacationDelete', { name: v.practitionerId ? (p0 ? p0.name : '?') : tr('Everyone (closure)'), from: fmtDate(v.from), to: fmtDate(v.to) }); })
			.then(function () { render(); note(back ? tr('Vacation deleted. {n} slots take place again.', { n: back }) : tr('Vacation deleted. Roll out the weekly pattern again to create slots for this period.'), 'ok'); });
	}
	function tabVacation() {
		var V = S.vac, ps = S.cfg.practitioners, ck = V.check;
		function reset(f) { return function (v) { f(v); V.check = null; render(); }; }
		var kids = [el('h3', {}, tr('Enter vacation')), el('p', { class: 'vp-hint' }, tr('For a short-notice absence such as illness, enter today as the start. The slots of today are listed first.')), el('div', { class: 'vp-row' }, [
			field(tr('Who'), select([['', tr('Everyone (closure)')]].concat(ps.map(function (x) { return [x.id, x.name]; })), V.practId, reset(function (v) { V.practId = v; }))),
			field(tr('From'), input('date', V.from, reset(function (v) { V.from = v; }))),
			V.allDay ? null : field(tr('Start time'), input('time', V.fromTime, reset(function (v) { V.fromTime = v; }))),
			field(tr('To'), input('date', V.to, reset(function (v) { V.to = v; }))),
			V.allDay ? null : field(tr('End time'), input('time', V.toTime, reset(function (v) { V.toTime = v; }))),
			el('label', { class: 'vp-check' }, [input('checkbox', V.allDay, reset(function (v) { V.allDay = v; })), tr('All day')]),
			field(tr('Label (optional)'), input('text', V.label, function (v) { V.label = v; })), button(tr('Check affected slots'), function () { guard(checkVacation()); }, 'primary')])];
		if (ck) {
			kids.push(el('div', { class: 'vp-stats' }, [stat(ck.free.length, tr('free slots will be shown as dropped')), stat(ck.booked.length, tr('booked slots are affected'))]));
			if (ck.booked.length) {
				kids.push(el('p', {}, tr('Mark booked slots for cancellation? Another service does the cancelling itself. Slots you do not mark stay as they are.')));
				kids.push(el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Cancel appointment'), tr('Slot'), tr('Type'), tr('Person'), tr('Contact')].map(function (h) { return el('th', {}, h); }))),
					el('tbody', {}, ck.booked.map(function (s) {
						var contact = [s.email, s.phone].filter(Boolean).join(' \u00B7 ');
						return el('tr', {}, [el('td', {}, s.state === 'cancel' ? tr('already marked') : input('checkbox', s.mark, function (v) { s.mark = v; }, { 'aria-label': tr('Cancel appointment') })),
							el('td', {}, fmtDate(s.date) + ' ' + C.fromMin(s.startMin)), el('td', {}, badge(s.typeCode, s.colorHex)), el('td', {}, C.fullName(s) + (V.practId ? '' : ' (' + s.practName + ')')),
							el('td', {}, contact || el('span', { class: 'vp-warn' }, tr('no contact details')))]);
					}))]));
			}
			kids.push(el('div', { class: 'vp-row vp-end' }, [button(tr('Discard'), function () { V.check = null; render(); }), button(tr('Save vacation'), function () { guard(saveVacation()); }, 'primary')]));
		}
		var list = S.cfg.vacations.slice().sort(function (a, b) { return a.from < b.from ? 1 : -1; });
		var card2 = [el('h3', {}, tr('Saved vacations'))];
		if (!list.length) { card2.push(el('p', { class: 'vp-hint' }, tr('No vacations saved yet.'))); } else {
			card2.push(el('table', { class: 'vp-table' }, el('tbody', {}, list.map(function (v) {
				var p = pract(v.practitionerId);
				return el('tr', {}, [el('td', {}, vacTimes(v)), el('td', {}, v.practitionerId ? (p ? p.name : '?') : tr('Everyone (closure)')), el('td', {}, v.label || ''),
					el('td', { class: 'vp-actions' }, v.to >= today() ? button(tr('Delete'), function () { if (root.confirm(tr('Delete this vacation?'))) { guard(deleteVacation(v)); } }) : el('span', { class: 'vp-hint' }, tr('past')))]);
			}))));
		}
		return [el('div', { class: 'vp-card' }, kids), el('div', { class: 'vp-card' }, card2)];
	}

	// ---------- tab: reduced staffing ----------
	function redTargets() { var R = S.red, ids = Object.keys(R.practIds).filter(function (k) { return R.practIds[k]; }); return ids.length ? ids.map(pract).filter(Boolean) : S.cfg.practitioners.slice(); }
	function redRule() {
		var R = S.red; checkRange(R.from, R.to);
		var n = parseInt(R.every, 10); if (!(n >= 2 && n <= 20)) { throw new Error(tr('Please enter a number between 2 and 20.')); }
		return { practitionerIds: Object.keys(R.practIds).filter(function (k) { return R.practIds[k]; }), from: R.from, to: R.to,
			weekdays: Object.keys(R.weekdays).filter(function (k) { return R.weekdays[k]; }).map(Number), typeCode: R.typeCode || '', every: n };
	}
	/** Queue all-day entries of one kind for a practitioner over a period, one per calendar year. Returns the extended chain. */
	function dayEntries(chain, jobs, p, kind, from, to, label, ref, batch) {
		var y1 = C.parseYmd(from).y, y2 = C.parseYmd(to).y, prefix = S.cfg.settings.cancelPrefix;
		for (var y = y1; y <= y2; y++) {
			(function (y) {
				chain = chain.then(function () { return ensureCal(p, y, true); }).then(function (cal) {
					var a = from > y + '-01-01' ? from : y + '-01-01', b = to < y + '-12-31' ? to : y + '-12-31', uid = 'vp-' + kind.substr(0, 3) + '-' + rnd(8);
					jobs.push(function () { return D.createEvent(cal.href, uid, C.buildIcs({ uid: uid, kind: kind, label: label, practId: p.id, ref: ref, batch: batch, date: a, endDate: b }, prefix)); });
				});
			})(y);
		}
		return chain;
	}
	/** Slots a vacation or a staffing rule dropped or marked take place again: dropped ones become free, marked ones booked. Future slots only. */
	function restoreOff(ref, practs, from, to) {
		var chain = Promise.resolve(), jobs = [];
		practs.forEach(function (p) { chain = chain.then(function () { return loadEvents(p, from, to, false).then(function (ev) { mySlots(ev, p).forEach(function (e) {
			if (e.offRef === ref && removable(e) && (e.state === 'off' || e.state === 'cancel')) { jobs.push(function () { return putSlot(e, { state: e.state === 'off' ? 'free' : 'booked' }); }); }
		}); ev.forEach(function (e) { if (e.kind === 'reduction' && e.ref === ref && e.practId === p.id && removable(e)) { jobs.push(function () { return D.deleteEvent(e.href, e.etag); }); } }); }); }); });
		return chain.then(function () { return jobs.length ? runJobs(jobs, tr('Writing calendar entries')) : null; }).then(function () { return jobs.length; });
	}
	function redText(r) {
		var who = (r.practitionerIds || []).length ? r.practitionerIds.map(function (id) { var p = pract(id); return p ? p.name : '?'; }).join(', ') : tr('Everyone');
		var days = (r.weekdays || []).length ? r.weekdays.map(function (d) { return weekdayName(d, 'short'); }).join(', ') : tr('every day');
		return tr('{who}: every {n}th slot is dropped, {days}, {type}', { who: who, n: r.every, days: days, type: r.typeCode || tr('all types') });
	}
	function checkReduction() {
		var R = S.red, rule, targets = redTargets(), free = [], booked = [], chain = Promise.resolve(); note('');
		return Promise.resolve().then(function () {
			rule = redRule(); if (!targets.length) { throw new Error(tr('Add a practitioner first.')); }
			progress(tr('Reading the calendar \u2026'));
			targets.forEach(function (p) {
				chain = chain.then(function () {
					return loadEvents(p, rule.from, rule.to, false).then(function (ev) {
						var slots = mySlots(ev, p).filter(function (s) { return removable(s) && C.reductionN({ reductions: [rule] }, p.id, s.date, s.typeCode) > 0; });
						C.thin(slots, rule.every).forEach(function (t) {
							t.slot.practName = p.name;
							if (t.slot.state === 'free') { free.push(t.slot); } else if (t.slot.state === 'booked' || t.slot.state === 'cancel') { t.slot.opt = 'next'; t.slot.run = t.run; booked.push(t.slot); }
						});
					});
				});
			});
			return chain;
		}).then(function () { progress(''); R.check = { rule: rule, free: free, booked: booked }; render(); });
	}
	function saveReduction() {
		var R = S.red, ck = R.check, id = rnd(5), del = ck.free.slice(), marked = [], jobs;
		ck.booked.forEach(function (s) {
			if (s.opt === 'cancel') { if (s.state === 'booked') { marked.push(s); } return; }
			if (s.opt !== 'next') { return; }
			// the booked slot stays; the next free slot of the same run that is not dropped already goes instead
			var i = s.run.indexOf(s), sub = null;
			for (var k = i + 1; k < s.run.length && !sub; k++) { if (s.run[k].state === 'free' && del.indexOf(s.run[k]) < 0) { sub = s.run[k]; } }
			for (var j = i - 1; j >= 0 && !sub; j--) { if (s.run[j].state === 'free' && del.indexOf(s.run[j]) < 0) { sub = s.run[j]; } }
			if (sub) { del.push(sub); }
		});
		// nothing is deleted: free slots stay as dropped, booked ones are marked, both with the reason
		var label = R.label.trim() || tr('Reduced staffing'), batch = rnd(6), targets = redTargets(), chain = Promise.resolve(), dayJobs = [];
		var reason = tr('{label} {period}, entered on {date} by {user}', { label: label, period: fmtDate(ck.rule.from) + ' \u2013 ' + fmtDate(ck.rule.to), date: fmtDate(today()), user: S.uid || '?' });
		// the cause is visible in the calendar as an all-day entry over the period, one per practitioner
		targets.forEach(function (p) { chain = dayEntries(chain, dayJobs, p, 'reduction', ck.rule.from, ck.rule.to, label + ' \u00B7 ' + p.name, id, batch); });
		jobs = del.map(function (s) { return function () { return putSlot(s, { state: 'off', reason: reason, offRef: id }); }; }).concat(marked.map(function (s) { return function () { return putSlot(s, { state: 'cancel', reason: reason, offRef: id }); }; }));
		return chain.then(function () { jobs = jobs.concat(dayJobs); return jobs.length ? runJobs(jobs, tr('Thinning out slots')) : null; }).then(function () {
			S.cfg.reductions.push(Object.assign({ id: id, label: label }, ck.rule)); return save(true);
		}).then(function () {
			return logAdd('reduction', { text: redText(ck.rule), from: fmtDate(ck.rule.from), to: fmtDate(ck.rule.to), n: del.length, m: marked.length },
				{ practIds: targets.map(function (p) { return p.id; }), from: ck.rule.from, to: ck.rule.to, batch: batch, redId: id, marked: marked.map(function (s) { return s.uid; }), offed: del.map(function (s) { return s.uid; }) });
		}).then(function () { var n = del.length; R.check = null; R.label = ''; render(); note(tr('Saved. {n} free slots stay in the calendar as dropped. The rule also applies when rolling out this period again.', { n: n }), 'ok'); });
	}
	function tabStaffing() {
		var R = S.red, ps = S.cfg.practitioners, ck = R.check;
		function reset(f) { return function (v) { f(v); R.check = null; render(); }; }
		var kids = [el('h3', {}, tr('Enter reduced staffing')), el('p', { class: 'vp-hint' }, tr('When practitioners are there but less support staff, slots can be thinned out for a period: every n-th slot of a block is dropped. The times of the other slots stay as they are.')),
			el('div', { class: 'vp-row' }, [field(tr('From'), input('date', R.from, reset(function (v) { R.from = v; }))), field(tr('To'), input('date', R.to, reset(function (v) { R.to = v; }))),
				field(tr('Drop every n-th slot'), input('number', R.every, reset(function (v) { R.every = v; }), { min: '2', max: '20', step: '1', id: 'vp-red-every' })),
				field(tr('Type'), select([['', tr('All types')]].concat(S.cfg.types.map(function (t) { return [t.code, t.code + ' \u2013 ' + t.name]; })), R.typeCode, reset(function (v) { R.typeCode = v; }))),
				field(tr('Label (optional)'), input('text', R.label, function (v) { R.label = v; }, { id: 'vp-red-label' }))]),
			el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('For whom (none ticked = everyone):')), ps.map(function (p) { return el('label', { class: 'vp-check' }, [input('checkbox', !!R.practIds[p.id], reset(function (v) { R.practIds[p.id] = v; })), p.name]); })]),
			el('div', { class: 'vp-row vp-row-mid' }, [el('span', { class: 'vp-label' }, tr('Weekdays (none ticked = every day):')), [1, 2, 3, 4, 5, 6, 7].map(function (d) { return el('label', { class: 'vp-check' }, [input('checkbox', !!R.weekdays[d], reset(function (v) { R.weekdays[d] = v; })), weekdayName(d, 'short')]); })]),
			button(tr('Check affected slots'), function () { guard(checkReduction()); }, 'primary')];
		if (ck) {
			kids.push(el('div', { class: 'vp-stats' }, [stat(ck.free.length, tr('free slots will be dropped')), stat(ck.booked.length, tr('booked slots fall under the rule'))]));
			if (ck.booked.length) {
				kids.push(el('p', {}, tr('Choose for each booked slot what should happen. Another service does the cancelling itself.')));
				kids.push(el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Slot'), tr('Type'), tr('Person'), tr('Contact'), tr('Option')].map(function (h) { return el('th', {}, h); }))),
					el('tbody', {}, ck.booked.map(function (s) {
						var contact = [s.email, s.phone].filter(Boolean).join(' \u00B7 ');
						return el('tr', {}, [el('td', {}, fmtDate(s.date) + ' ' + C.fromMin(s.startMin)), el('td', {}, badge(s.typeCode, s.colorHex)), el('td', {}, C.fullName(s) + ' (' + s.practName + ')'),
							el('td', {}, contact || el('span', { class: 'vp-warn' }, tr('no contact details'))),
							el('td', {}, s.state === 'cancel' ? tr('already marked') : select([['next', tr('Keep it, drop the next free slot instead')], ['cancel', tr('Mark for cancellation')], ['keep', tr('Keep it, drop nothing instead')]], s.opt, function (v) { s.opt = v; }, { 'aria-label': tr('Option') }))]);
					}))]));
			}
			kids.push(el('div', { class: 'vp-row vp-end' }, [button(tr('Discard'), function () { R.check = null; render(); }), button(tr('Save reduced staffing'), function () { guard(saveReduction()); }, 'primary')]));
		}
		var list = S.cfg.reductions.slice().sort(function (a, b) { return a.from < b.from ? 1 : -1; }), card2 = [el('h3', {}, tr('Saved periods of reduced staffing'))];
		if (!list.length) { card2.push(el('p', { class: 'vp-hint' }, tr('Nothing saved yet.'))); } else {
			card2.push(el('table', { class: 'vp-table' }, el('tbody', {}, list.map(function (r) {
				return el('tr', {}, [el('td', {}, fmtDate(r.from) + ' \u2013 ' + fmtDate(r.to)), el('td', {}, redText(r)),
					el('td', { class: 'vp-actions' }, r.to >= today() ? button(tr('Delete'), function () {
						if (!root.confirm(tr('Delete this rule? Slots it dropped take place again.'))) { return; }
						var who = (r.practitionerIds || []).length ? r.practitionerIds.map(pract).filter(Boolean) : S.cfg.practitioners.slice();
						guard(restoreOff(r.id, who, r.from, r.to).then(function () { S.cfg.reductions = S.cfg.reductions.filter(function (x) { return x.id !== r.id; }); return save(true); }).then(function () { return logAdd('reductionDelete', { text: redText(r), from: fmtDate(r.from), to: fmtDate(r.to) }); }).then(render));
					}) : el('span', { class: 'vp-hint' }, tr('past')))]);
			}))));
		}
		return [el('div', { class: 'vp-card' }, kids), el('div', { class: 'vp-card' }, card2)];
	}

	// ---------- tab: appointment types ----------
	/**
	 * Slots carry their colour themselves, so a new colour of a type only reaches slots created afterwards.
	 * This gives the future slots of the type the colour chosen now, booked ones included, for every practitioner.
	 */
	function recolor(t) {
		var from = today(), to = C.addDays(from, 730), found = [], chain = save(true); note('');
		S.cfg.practitioners.forEach(function (p) {
			chain = chain.then(function () { progress(tr('Reading the calendar \u2026')); return loadEvents(p, from, to, false); }).then(function (ev) {
				var hex = typeColor(t, p.id);
				mySlots(ev, p).forEach(function (r) { if (r.typeCode === t.code && removable(r) && C.isHex(hex) && String(r.colorHex || '').toUpperCase() !== hex.toUpperCase()) { found.push({ r: r, p: p, hex: hex }); } });
			});
		});
		return chain.then(function () {
			progress('');
			if (!found.length) { note(tr('All future slots of {code} already have this colour.', { code: t.code }), 'ok'); return null; }
			if (!root.confirm(tr('Give {n} future slots of {code} the new colour?', { n: found.length, code: t.code }))) { return null; }
			var ids = []; found.forEach(function (f) { if (ids.indexOf(f.p.id) < 0) { ids.push(f.p.id); } });
			return runJobs(found.map(function (f) { return function () { return putSlot(f.r, { colorHex: f.hex }); }; }), tr('Changing'))
				.then(function () { return logAdd('recolor', { n: found.length, code: t.code }, { practIds: ids, from: from, to: to, anyState: true, items: found.map(function (f) { return { u: f.r.uid, c: f.r.typeCode, h: f.r.colorHex, f: f.r.paid ? 1 : 0 }; }) }); })
				.then(function () { note(tr('{n} slots of {code} have the new colour.', { n: found.length, code: t.code }), 'ok'); });
		}, function (e) { progress(''); throw e; });
	}
	function tabTypes() {
		var used = {}; S.cfg.types.forEach(function (t) { used[String(t.color).toUpperCase()] = (used[String(t.color).toUpperCase()] || []).concat(t.code); });
		var rows = [];
		S.cfg.types.forEach(function (t, i) {
			rows.push(el('tr', {}, [
				el('td', {}, input('text', t.code, function (v) { t.code = v.trim().substr(0, 6); render(); }, { maxlength: '6', size: '6', 'aria-label': tr('Short code') })),
				el('td', {}, input('text', t.name, function (v) { t.name = v; }, { 'aria-label': tr('Name') })),
				el('td', {}, button([badge(t.code, t.color), ' ', tr('Choose colour')], function () { S.colorRow = S.colorRow === t.id ? null : t.id; render(); }, '', { 'aria-expanded': String(S.colorRow === t.id) })),
				el('td', {}, input('number', t.duration, function (v) { t.duration = Math.max(5, Math.min(480, parseInt(v, 10) || 20)); render(); }, { min: '5', max: '480', step: '5', 'aria-label': tr('Duration in minutes') })),
				el('td', {}, el('label', { class: 'vp-check' }, [input('checkbox', t.paid, function (v) { t.paid = v; }), tr('paid')])),
				el('td', {}, input('text', t.resource || '', function (v) { t.resource = v.trim(); }, { 'aria-label': tr('One-off resource'), placeholder: tr('e.g. ultrasound'), size: '12' })),
				el('td', { class: 'vp-actions' }, [button(tr('Use colour for existing slots'), function () { guard(recolor(t)); }, '', { 'data-recolor': t.id, title: tr('Give the future slots of this type in the calendar the colour chosen here') }),
				button(tr('Remove'), function () {
					if (S.cfg.patterns.some(function (p) { return p.blocks.some(function (b) { return b.typeId === t.id; }); })) { note(tr('This type is used in a weekly pattern. Remove it there first.'), 'error'); return; }
					guard(loadWaiters().then(function (rows) {
						var n = rows.filter(function (w) { return w.typeCode === t.code && (w.status === 'wait' || w.status === 'offered'); }).length;
						if (n) { note(tr('{n} people on the waiting list wait for {code}. Remove them there or wait until they are done.', { n: n, code: t.code }), 'error'); return; }
						var at = S.cfg.types.indexOf(t); if (at >= 0) { S.cfg.types.splice(at, 1); } S.cfg.practitioners.forEach(function (p) { if (Array.isArray(p.types)) { p.types = p.types.filter(function (x) { return x !== t.id; }); } }); render();
					}));
				})])]));
			if (S.colorRow === t.id) {
				rows.push(el('tr', { class: 'vp-palrow' }, el('td', { colspan: '8' }, [
					el('div', { class: 'vp-palette' }, C.PASTELS.map(function (c) {
						var sel = String(t.color).toUpperCase() === c[1], others = (used[c[1]] || []).filter(function (x) { return x !== t.code; });
						return el('div', { class: 'vp-swatchbox' }, [el('button', { type: 'button', class: 'vp-swatch' + (sel ? ' vp-swatch-sel' : ''), style: 'background:' + c[1], 'aria-label': tr(c[0]), 'aria-pressed': String(sel), onclick: function () { t.color = c[1]; render(); } }),
							el('span', {}, tr(c[0])), el('span', { class: 'vp-hint' }, others.length ? tr('used by {codes}', { codes: others.join(', ') }) : '')]);
					})),
					el('div', { class: 'vp-row' }, [field(tr('Own colour'), input('color', C.isHex(t.color) ? t.color : '#BFE3C6', function (v) { t.color = v.toUpperCase(); render(); })), el('span', { class: 'vp-hint' }, tr('The palette holds pastel colours that the Calendar app shows exactly as chosen. A colour of your own is shown there as the nearest named colour.'))])])));
			}
		});
		var byName = {}; S.cfg.types.forEach(function (t) { var n = C.nearestColorName(t.color); (byName[n] = byName[n] || []).push(t.code); });
		var clashes = Object.keys(byName).filter(function (k) { return byName[k].length > 1; }).map(function (k) { return byName[k].join(', '); });
		return [el('div', { class: 'vp-card' }, [el('p', { class: 'vp-hint' }, tr('Short code and colour appear on every slot in the calendar. Changes apply to slots created from now on.')),
			clashes.length ? el('p', { class: 'vp-warn' }, tr('The Calendar app only knows named colours. These types get the same colour there: {codes}. Choose colours from the palette to keep them apart.', { codes: clashes.join(' / ') })) : null,
			el('table', { class: 'vp-table vp-cards' }, [el('thead', {}, el('tr', {}, [tr('Short code'), tr('Name'), tr('Colour'), tr('Minutes'), tr('Cost'), tr('One-off resource'), ''].map(function (h) { return el('th', {}, h); }))), el('tbody', {}, rows)]),
			el('div', { class: 'vp-row' }, [button(tr('Add type'), function () {
				// a new type is offered by nobody until it is switched on for a practitioner
				S.cfg.practitioners.forEach(function (p) { if (!Array.isArray(p.types)) { p.types = S.cfg.types.map(function (t) { return t.id; }); } });
				S.cfg.types.push({ id: rnd(4), code: 'NEU', name: '', color: C.PASTELS[S.cfg.types.length % 16][1], duration: 20, paid: true }); render(); }),
				button(tr('Save'), function () { guard(Promise.resolve().then(validateTypes).then(function () { return save(); })); }, 'primary')])]), chainsCard()];
	}
	/** Chains of appointments, set up freely: the first step is the appointment the chain starts from, each further step comes some days after the one before, within a tolerance. */
	function chainsCard() {
		var cs = S.cfg.chains, typeOpts = S.cfg.types.map(function (t) { return [t.id, t.code + ' – ' + t.name]; }), num = function (v) { return Math.max(0, parseInt(v, 10) || 0); };
		var kids = [el('h3', {}, tr('Chains of appointments')), el('p', { class: 'vp-hint' }, tr('A chain books several appointments for one person at once, e.g. for regular check-ups. Step 1 is the appointment the chain starts from; each further step comes the given number of days after the step before, give or take the tolerance. From a booked appointment in the slot list, "Plan a chain" proposes free slots; where none is free, you can overbook.'))];
		cs.forEach(function (c, ci) {
			kids.push(el('div', { class: 'vp-chain' }, [el('div', { class: 'vp-row' }, [field(tr('Name of the chain'), input('text', c.name || '', function (v) { c.name = v; }, { 'aria-label': tr('Name of the chain') })),
				button(tr('Remove chain'), function () { if (root.confirm(tr('Remove the chain "{name}"? Appointments booked with it stay.', { name: c.name || '…' }))) { cs.splice(ci, 1); render(); } })]),
				el('table', { class: 'vp-table vp-cards' }, [el('thead', {}, el('tr', {}, [tr('Step'), tr('Appointment type'), tr('Days after the step before'), tr('± days'), ''].map(function (h) { return el('th', {}, h); }))),
					el('tbody', {}, c.steps.map(function (st, si) {
						return el('tr', {}, [el('td', {}, String(si + 1)), el('td', { class: 'vp-c-wide' }, select(typeOpts, st.typeId, function (v) { st.typeId = v; }, { 'aria-label': tr('Appointment type') + ' ' + (si + 1) })),
							el('td', si ? { 'data-label': tr('Days after the step before') } : {}, si ? input('number', String(st.afterDays || 0), function (v) { st.afterDays = num(v); }, { min: '0', size: '4', 'aria-label': tr('Days after the step before') + ' ' + (si + 1) }) : tr('start')),
							el('td', { 'data-label': tr('± days') }, si ? input('number', String(st.toleranceDays || 0), function (v) { st.toleranceDays = num(v); }, { min: '0', size: '3', 'aria-label': tr('± days') + ' ' + (si + 1) }) : ''),
							el('td', { class: 'vp-actions' }, c.steps.length > 1 ? button(tr('Remove'), function () { c.steps.splice(si, 1); render(); }) : null)]);
					}))]),
				button(tr('Add step'), function () { var l = c.steps[c.steps.length - 1]; c.steps.push({ typeId: l ? l.typeId : (S.cfg.types[0] || {}).id, afterDays: 28, toleranceDays: 3 }); render(); })]));
		});
		kids.push(el('div', { class: 'vp-row' }, [button(tr('Add chain'), function () { var t = S.cfg.types[0]; cs.push({ id: rnd(4), name: '', steps: [{ typeId: t ? t.id : '', afterDays: 0, toleranceDays: 0 }, { typeId: t ? t.id : '', afterDays: 28, toleranceDays: 3 }] }); render(); }),
			button(tr('Save'), function () { guard(Promise.resolve().then(validateChains).then(function () { return save(); })); }, 'primary')]));
		return el('div', { class: 'vp-card', id: 'vp-chains' }, kids);
	}
	function validateChains() {
		S.cfg.chains.forEach(function (c) {
			if (!String(c.name || '').trim()) { throw new Error(tr('Every chain needs a name.')); }
			if (c.steps.length < 2) { throw new Error(tr('The chain "{name}" needs at least two steps.', { name: c.name })); }
			if (c.steps.some(function (st) { return !C.byId(S.cfg.types, st.typeId); })) { throw new Error(tr('A step of the chain "{name}" has no appointment type.', { name: c.name })); }
		});
	}
	function validateTypes() {
		var seen = {}; S.cfg.types.forEach(function (t) {
			if (!t.code) { throw new Error(tr('Every appointment type needs a short code.')); }
			// the title of an entry is read without regard to case, so "kv" and "KV" would be the same code there
			var k = t.code.toLowerCase(); if (seen[k]) { throw new Error(tr('The short code {code} is used twice.', { code: t.code })); } seen[k] = 1;
		});
	}

	// ---------- tab: practitioners ----------
	function tabPractitioners() {
		var writable = S.cals.filter(function (c) { return c.writable; });
		var rows = S.cfg.practitioners.map(function (p, i) {
			var years = Object.keys(p.calendars || {}).sort().map(function (y) { var c = calByKey(p.calendars[y]); return y + ': ' + (c ? c.displayname : tr('not available to you')); });
			var calCell = [select([['auto', tr('New calendar per year (automatic)')], ['fixed', tr('Use an existing calendar')]], p.calMode, function (v) { p.calMode = v; render(); }, { 'aria-label': tr('Calendar') })];
			if (p.calMode === 'fixed') {
				var opts = [['', tr('Please choose …')]].concat(writable.map(function (c) { return [c.key, c.displayname + (c.shared ? ' (' + tr('shared by {owner}', { owner: c.owner }) + ')' : '')]; }));
				if (p.fixedCal && !calByKey(p.fixedCal)) { opts.push([p.fixedCal, tr('not available to you')]); }
				calCell.push(select(opts, p.fixedCal || '', function (v) { p.fixedCal = v; }, { 'aria-label': tr('Existing calendar') }));
			} else { calCell.push(el('div', { class: 'vp-hint' }, years.length ? years.join(' · ') : tr('The calendar is created when slots are first planned for a year.'))); }
			calCell.push(el('div', { class: 'vp-typechips', role: 'group', 'aria-label': tr('Appointment types of {name}', { name: p.name || '…' }) }, [el('span', { class: 'vp-label' }, tr('Appointment types:'))].concat(S.cfg.types.map(function (t) {
				var on = offers(p, t.id);
				return el('button', { type: 'button', class: 'vp-typechip' + (on ? '' : ' vp-typechip-off'), 'aria-pressed': String(on), title: t.name + ' \u2013 ' + (on ? tr('offered; click to switch off') : tr('not offered; click to switch on')), onclick: function () { toggleType(p, t.id); render(); if (!offers(p, t.id)) { guard(warnStranded(p, t)); } } }, badge(t.code, typeColor(t, p.id)));
			}))));
			if (!p.durations || Array.isArray(p.durations)) { p.durations = {}; }
			var own = Object.keys(p.colors || {}).filter(function (k) { return C.isHex(p.colors[k]) && C.byId(S.cfg.types, k); }).length
				+ Object.keys(p.durations).filter(function (k) { return +p.durations[k] > 0 && C.byId(S.cfg.types, k); }).length;
			calCell.push(el('div', {}, button(tr('Own colours and durations') + (own ? ' (' + own + ')' : ''), function () { S.colorPract = S.colorPract === p.id ? null : p.id; render(); }, '', { 'aria-expanded': String(S.colorPract === p.id) })));
			if (S.colorPract === p.id) {
				calCell.push(el('p', { class: 'vp-hint' }, tr('Own colours take precedence over the colours of the appointment types. Slots that exist keep their colour until they are rolled out again or applied to the future.')));
				calCell.push(el('p', { class: 'vp-hint' }, tr('An own duration cuts the slots of this practitioner from the next rollout on; empty means the duration of the type. Slots that exist keep their length.')));
				calCell.push(el('div', { class: 'vp-owncolors' }, typesOf(p).map(function (t) {
					var cur = C.isHex(p.colors[t.id]) ? p.colors[t.id].toUpperCase() : '', opts = [['', tr('System colour')]].concat(C.PASTELS.map(function (c) { return [c[1], tr(c[0])]; }));
					if (cur && !C.PASTELS.some(function (c) { return c[1] === cur; })) { opts.push([cur, cur]); }
					return el('div', { class: 'vp-row vp-row-mid' }, [badge(t.code, typeColor(t, p.id)), el('span', { class: 'vp-owncolor-name' }, t.name),
						select(opts, cur, function (v) { if (v) { p.colors[t.id] = v; } else { delete p.colors[t.id]; } render(); }, { 'aria-label': tr('Colour for {code}', { code: t.code }) }),
						input('color', cur || (C.isHex(t.color) ? t.color : '#D3D3D3'), function (v) { p.colors[t.id] = v.toUpperCase(); render(); }, { 'aria-label': tr('Own colour for {code}', { code: t.code }) }),
						el('span', { class: 'vp-owndur' }, [input('number', p.durations[t.id] > 0 ? String(p.durations[t.id]) : '', function (v) { var m = parseInt(v, 10); if (m > 0) { p.durations[t.id] = Math.max(5, Math.min(480, m)); } else { delete p.durations[t.id]; } render(); },
							{ min: '5', max: '480', step: '5', size: '4', placeholder: String(t.duration), 'aria-label': tr('Own duration for {code} in minutes', { code: t.code }) }), el('span', { class: 'vp-hint' }, tr('min'))])]);
				})));
			}
			return el('tr', {}, [el('td', {}, input('text', p.name, function (v) { p.name = v; }, { 'aria-label': tr('Name') })), el('td', { class: 'vp-c-wide' }, calCell),
				el('td', { class: 'vp-actions' }, button(tr('Remove'), function () { guard(removePract(p)); }))]);
		});
		return el('div', { class: 'vp-card' }, [el('p', { class: 'vp-hint' }, tr('What you may do here follows from your rights in Nextcloud alone. To let colleagues plan a calendar, share it with them in the Calendar app with write access.')),
			el('table', { class: 'vp-table vp-cards' }, [el('thead', {}, el('tr', {}, [tr('Name'), tr('Calendar'), ''].map(function (h) { return el('th', {}, h); }))), el('tbody', {}, rows)]),
			el('div', { class: 'vp-row' }, [button(tr('Add practitioner'), function () { S.cfg.practitioners.push({ id: rnd(4), name: '', calMode: 'auto', calendars: {}, fixedCal: '', colors: {}, types: S.cfg.types.map(function (t) { return t.id; }) }); render(); }),
				button(tr('Save'), function () { guard(Promise.resolve().then(function () { S.cfg.practitioners.forEach(function (p) { if (!String(p.name).trim()) { throw new Error(tr('Every practitioner needs a name.')); } }); return save(); })); }, 'primary')])]);
	}

	// ---------- tab: import ----------
	/** Rules in the form the core takes: the text a title starts with and the code of the type it stands for. */
	function importRules() { return S.cfg.importRules.map(function (r) { var t = C.byId(S.cfg.types, r.typeId); return t && String(r.text || '').trim() ? { text: r.text, typeCode: t.code, type: t } : null; }).filter(Boolean); }
	/** Read the old calendar and work out what the import would do. Nothing is written. */
	function checkImport() {
		var I = S.imp, p = pract(I.practId), cal = calByKey(I.calKey), rules = importRules(), def = C.byId(S.cfg.types, S.cfg.importDefault); note('');
		return Promise.resolve().then(function () {
			checkRange(I.from, I.to);
			if (!p) { throw new Error(tr('Add a practitioner first.')); }
			if (!cal) { throw new Error(tr('Choose the old calendar.')); }
			if (!def) { throw new Error(tr('Choose the type for entries no rule fits.')); }
			progress(tr('Reading the calendar \u2026'));
			return Promise.all([D.query(cal.href, C.zonedToUtc(I.from, 0, tz()), C.zonedToUtc(C.addDays(I.to, 1), 0, tz()), true), loadEvents(p, I.from, I.to, false)]);
		}).then(function (res) {
			var own = mySlots(res[1], p), done = {}, ck = { create: [], fill: [], conflicts: [], doubles: [], past: 0, already: 0, other: 0, unmatched: [], byType: {}, cal: cal, from: I.from, to: I.to, practId: p.id };
			// slots and notes of an earlier import
			res[1].forEach(function (s) { if (s.ref && s.ref.indexOf('imp:') === 0) { done[s.ref] = 1; } });
			res[0].forEach(function (r) {
				C.parseIcs(r.ics).forEach(function (v) {
					var it = C.importEntry(v, tz(), rules, def.code); if (!it) { ck.other++; return; }
					if (it.date < I.from || it.date > I.to) { return; }
					if (it.start.getTime() <= nowMs()) { ck.past++; return; }
					it.ref = 'imp:' + it.uid + ':' + C.utcStamp(it.start);
					if (done[it.ref]) { ck.already++; return; }
					var hit = own.filter(function (s) { return overlaps(it, s); });
					// a free slot at exactly this time is booked instead of doubled
					if (hit.length === 1 && hit[0].state === 'free' && hit[0].startMin === it.startMin && hit[0].endMin === it.endMin && (it.person || it.firstName) && !hit[0].taken) { hit[0].taken = true; it.slot = hit[0]; ck.fill.push(it); }
					else if (hit.length) { it.other = C.fromMin(hit[0].startMin) + '\u2013' + C.fromMin(hit[0].endMin) + ' ' + hit[0].typeCode + (C.fullName(hit[0]) ? ': ' + C.fullName(hit[0]) : ''); ck.conflicts.push(it); return; }
					else {
						// two entries of the old calendar at the same time: a double booking there, or a note beside an appointment
						var twin = ck.create.filter(function (x) { return overlaps(it, x); })[0];
						if (twin) { it.other = C.fromMin(twin.startMin) + '\u2013' + C.fromMin(twin.endMin) + ' ' + (twin.title || '\u2013'); it.double = true; ck.doubles.push(it); return; }
						ck.create.push(it);
					}
					if (!it.matched) { ck.unmatched.push(it); }
					var code = it.slot ? it.slot.typeCode : it.typeCode; ck.byType[code] = (ck.byType[code] || 0) + 1;
				});
			});
			progress(''); I.check = ck; render();
		}, function (e) { progress(''); throw e; });
	}
	/** Copy the old entries into the calendar of the practitioner as VisitPlan slots. The old calendar is not touched. */
	function runImport() {
		var I = S.imp, ck = I.check, p = pract(ck.practId), batch = rnd(6), prefix = S.cfg.settings.cancelPrefix;
		// entries without a rule: left out, turned into a note, or given the type chosen for them
		// entries the preview lets the user decide on: without a rule, or overlapping another old entry (those stay out unless ticked)
		function ch(it) { return ((!it.matched || it.double) && I.choice[it.ref]) || (it.double ? { skip: true } : {}); }
		var all = ck.create.concat(ck.fill).concat(ck.doubles).filter(function (it) { return !ch(it).skip; }), notes = all.filter(function (it) { return ch(it).as === 'note'; });
		var fills = ck.fill.filter(function (it) { return all.indexOf(it) >= 0 && notes.indexOf(it) < 0; }), slots = ck.create.concat(ck.doubles).filter(function (it) { return all.indexOf(it) >= 0 && notes.indexOf(it) < 0; });
		return save(true).then(function () { return calsFor(p, slots.concat(notes).map(function (x) { return x.date; })); }).then(function (cals) {
			var jobs = slots.map(function (it) {
				return function () {
					var t = C.byId(S.cfg.types, ch(it).as) || typeByCode(it.typeCode), uid = 'vp-' + rnd(10), has = !!(it.person || it.firstName);
					var ev = { uid: uid, kind: 'slot', state: has ? 'booked' : 'free', typeCode: t ? t.code : it.typeCode, paid: !!(t && t.paid), colorHex: t ? typeColor(t, p.id) : '', practId: p.id, batch: batch, ref: it.ref,
						start: it.start, end: it.end, person: it.person, firstName: it.firstName, note: it.note, sms: false, email: '', phone: '', notes: it.description, location: it.location };
					return D.createEvent(cals[C.parseYmd(it.date).y].href, uid, C.buildIcs(ev, prefix));
				};
			}).concat(notes.map(function (it) {
				// a note is an ordinary entry with the old title: no slot, nothing to book
				return function () { var uid = 'vp-note-' + rnd(8); return D.createEvent(cals[C.parseYmd(it.date).y].href, uid, C.buildIcs({ uid: uid, kind: 'note', label: it.title, description: it.description, location: it.location, practId: p.id, batch: batch, ref: it.ref, start: it.start, end: it.end }, prefix)); };
			})).concat(fills.map(function (it) { return function () { return putSlot(it.slot, { state: 'booked', person: it.person, firstName: it.firstName, note: it.note, notes: it.slot.notes || it.description }); }; }));
			ck.n = jobs.length; ck.filled = fills;
			return jobs.length ? runJobs(jobs, tr('Writing calendar entries')) : null;
		}).then(function () {
			var n = ck.n;
			// no names in the log: the batch finds the imported slots again
			return logAdd('import', { n: n, cal: ck.cal.displayname, name: p.name, from: fmtDate(ck.from), to: fmtDate(ck.to) }, { practId: p.id, from: ck.from, to: ck.to, batch: batch, imported: true, filled: ck.filled.map(function (it) { return it.slot.uid; }) })
				.then(function () { I.check = null; render(); note(tr('{n} entries were imported. The old calendar was not changed.', { n: n }), 'ok'); });
		});
	}
	function tabImport() {
		var I = S.imp, ps = S.cfg.practitioners, ck = I.check, cfg = S.cfg;
		if (!ps.length) { return el('div', { class: 'vp-card' }, [el('p', {}, tr('Add a practitioner first.'))]); }
		if (!pract(I.practId)) { I.practId = ps[0].id; }
		if (!C.isDate(I.from)) { I.from = today(); } if (!C.isDate(I.to)) { I.to = C.addDays(today(), 365); }
		if (!C.byId(cfg.types, cfg.importDefault)) { cfg.importDefault = cfg.types.length ? cfg.types[0].id : ''; }
		// a first set of rules: one per type, its short code
		if (!cfg.importRules.length && !I.seeded) { I.seeded = true; cfg.importRules = cfg.types.map(function (t) { return { id: rnd(4), text: t.code, typeId: t.id }; }); }
		function reset(f) { return function (v) { f(v); I.check = null; render(); }; }
		var typeOpts = cfg.types.map(function (t) { return [t.id, t.code + ' \u2013 ' + t.name]; });
		var kids = [el('h3', {}, tr('Import entries from an old calendar')),
			el('ul', { class: 'vp-howto' }, [tr('The entries of the old calendar are copied into the calendar of the practitioner as slots.'), tr('The old calendar is not changed.'), tr('Only entries in the future are imported.'), tr('You see a preview first. Nothing is written before you press \u201CImport now\u201D.')].map(function (x) { return el('li', {}, x); })),
			el('div', { class: 'vp-row' }, [
				field(tr('Old calendar'), select([['', tr('Please choose')]].concat(S.cals.map(function (c) { return [c.key, c.displayname + (c.shared ? ' (' + c.owner + ')' : '')]; })), I.calKey, reset(function (v) { I.calKey = v; }), { id: 'vp-imp-cal' })),
				field(tr('Import for'), select(ps.map(function (x) { return [x.id, x.name]; }), I.practId, reset(function (v) { I.practId = v; }))),
				field(tr('From'), input('date', I.from, reset(function (v) { I.from = v; }))), field(tr('To'), input('date', I.to, reset(function (v) { I.to = v; })))]),
			el('h3', {}, tr('Rules')),
			el('p', { class: 'vp-hint' }, tr('A rule fits when the title of an entry starts with the text. What follows is the name: \u201CGYN M\u00FCller, Anna\u201D or \u201CGYN: Anna M\u00FCller\u201D.')),
			el('table', { class: 'vp-table vp-states' }, [el('thead', {}, el('tr', {}, [tr('Title starts with'), tr('Appointment type'), ''].map(function (h) { return el('th', {}, h); }))),
				el('tbody', {}, cfg.importRules.map(function (r) {
					return el('tr', {}, [el('td', {}, input('text', r.text, reset(function (v) { r.text = v; }), { 'aria-label': tr('Title starts with') })), el('td', {}, select(typeOpts, r.typeId, reset(function (v) { r.typeId = v; }), { 'aria-label': tr('Appointment type') })),
						el('td', { class: 'vp-actions' }, button(tr('Remove rule'), function () { cfg.importRules = cfg.importRules.filter(function (x) { return x !== r; }); I.check = null; render(); }))]);
				}))]),
			el('div', { class: 'vp-row vp-row-mid' }, [button(tr('Add rule'), function () { cfg.importRules.push({ id: rnd(4), text: '', typeId: cfg.types.length ? cfg.types[0].id : '' }); I.check = null; render(); }),
				field(tr('Entries no rule fits get the type'), select(typeOpts, cfg.importDefault, reset(function (v) { cfg.importDefault = v; }), { id: 'vp-imp-default' })),
				button(tr('Show preview'), function () { guard(checkImport()); }, 'primary')])];
		if (ck) {
			var n = ck.create.length + ck.fill.length;
			kids.push(el('div', { class: 'vp-stats' }, [stat(n, tr('entries will be imported')), stat(ck.unmatched.length, tr('of them without a fitting rule')), stat(ck.conflicts.length, tr('are left out: a slot is already there')), stat(ck.doubles.length, tr('overlap another old entry: tick below what to import')), stat(ck.already, tr('were imported before'))]));
			kids.push(el('p', { class: 'vp-hint' }, Object.keys(ck.byType).sort().map(function (c) { return c + ': ' + ck.byType[c]; }).join(' \u00B7 ') + (ck.fill.length ? ' \u00B7 ' + tr('{n} of them go into free slots that are already there', { n: ck.fill.length }) : '')
				+ (ck.past ? ' \u00B7 ' + tr('{n} entries lie in the past and stay out', { n: ck.past }) : '') + (ck.other ? ' \u00B7 ' + tr('{n} all-day, cancelled or VisitPlan entries are skipped', { n: ck.other }) : '')));
			var sample = function (list, title, third) {
				if (!list.length) { return; }
				kids.push(el('h3', {}, title + ' (' + list.length + ')'));
				kids.push(el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Slot'), tr('Title in the old calendar'), third || tr('Becomes')].map(function (h) { return el('th', {}, h); }))),
					el('tbody', {}, list.slice(0, 30).map(function (it) { return el('tr', {}, [el('td', {}, fmtDate(it.date) + ' ' + C.fromMin(it.startMin) + '\u2013' + C.fromMin(it.endMin)), el('td', {}, it.title || '\u2013'), el('td', {}, third ? it.other : (it.slot ? it.slot.typeCode : it.typeCode) + (C.fullName(it) ? ': ' + C.fullName(it) : ''))]); }))]));
				if (list.length > 30) { kids.push(el('p', { class: 'vp-hint' }, tr('{n} more are not shown.', { n: list.length - 30 }))); }
			};
			sample(ck.create.concat(ck.fill).filter(function (it) { return it.matched; }).slice(0, 10), tr('Examples'));
			// lists in which every entry has a tick and its own target
			var asOpts = typeOpts.concat([['note', tr('Note in the calendar (no slot)')]]);
			var choiceTable = function (key, list, title, hint, defSkip, withOther) {
				if (!list.length) { return; }
				var shown = list.slice(0, 1000);
				var pick = function (it) { var t = it.matched ? typeByCode(it.typeCode) : null; return I.choice[it.ref] || (I.choice[it.ref] = { skip: defSkip, as: t ? t.id : cfg.importDefault }); };
				if (!I.bulkAs[key]) { I.bulkAs[key] = cfg.importDefault; }
				kids.push(el('h3', {}, title + ' (' + list.length + ')'));
				kids.push(el('p', { class: 'vp-hint' }, hint));
				kids.push(el('div', { class: 'vp-row vp-row-mid' }, [button(tr('Tick all'), function () { list.forEach(function (it) { pick(it).skip = false; }); render(); }, '', { 'data-imp-all': key }), button(tr('Untick all'), function () { list.forEach(function (it) { pick(it).skip = true; }); render(); }, '', { 'data-imp-none': key }),
					field(tr('Set all ticked to'), select(asOpts, I.bulkAs[key], function (v) { I.bulkAs[key] = v; })), button(tr('Apply'), function () { list.forEach(function (it) { if (!pick(it).skip) { pick(it).as = I.bulkAs[key]; } }); render(); })]));
				kids.push(el('table', { class: 'vp-table' }, [el('thead', {}, el('tr', {}, [tr('Import'), tr('Slot'), tr('Title in the old calendar'), withOther ? tr('Overlaps with') : null, tr('Becomes')].filter(Boolean).map(function (h) { return el('th', {}, h); }))),
					el('tbody', {}, shown.map(function (it) {
						var c = pick(it);
						return el('tr', {}, [el('td', {}, input('checkbox', !c.skip, function (v) { c.skip = !v; }, { 'data-imp-on': it.uid, 'aria-label': tr('Import') + ': ' + it.title })),
							el('td', {}, fmtDate(it.date) + ' ' + C.fromMin(it.startMin) + '\u2013' + C.fromMin(it.endMin)), el('td', {}, it.title || '\u2013'), withOther ? el('td', {}, it.other) : null,
							el('td', {}, select(asOpts, c.as, function (v) { c.as = v; }, { 'data-imp-as': it.uid, 'aria-label': tr('Becomes') + ': ' + it.title }))]);
					}))]));
				if (list.length > shown.length) { kids.push(el('p', { class: 'vp-hint' }, tr('{n} more are not shown.', { n: list.length - shown.length }))); }
			};
			choiceTable('unmatched', ck.unmatched, tr('Without a fitting rule'), tr('Tick what is to be imported and choose what it becomes. A note is copied as an ordinary calendar entry with its old title.'), false, false);
			choiceTable('doubles', ck.doubles, tr('Overlap another old entry'), tr('Two entries of the old calendar lie at the same time. These are left out unless you tick them. Ticked entries are imported beside the entry they overlap.'), true, true);
			sample(ck.conflicts, tr('Left out, a slot is already there'), tr('Slot that is already there'));
			kids.push(el('div', { class: 'vp-row vp-end' }, [button(tr('Discard'), function () { I.check = null; render(); }), (n || ck.doubles.length) ? button(tr('Import now'), function () {
				var left = ck.unmatched.filter(function (it) { return (I.choice[it.ref] || {}).skip; }).length, more = ck.doubles.filter(function (it) { return I.choice[it.ref] && !I.choice[it.ref].skip; }).length;
				if (root.confirm(tr('Import {n} entries into the calendar of {name}?', { n: n - left + more, name: pract(ck.practId).name }))) { guard(runImport()); }
			}, 'primary') : null]));
		}
		return el('div', { class: 'vp-card' }, kids);
	}

	// ---------- waiting list (Nachrückliste): task lists per practitioner and year ----------
	/** Value of the practitioner choice for people who take any practitioner. */
	var ANY = '*';
	/** Value of the waiting-list filter that shows every list: all practitioners and the people without a wish. */
	var ALL = '+all';
	/** The practice as owner of the waiting lists for people who take any practitioner; its entries carry no practitioner. */
	/** Waiting lists of versions before 0.5.30, one per practitioner and year plus the practice's. Read during the change-over, never created. */
	function practice() { if (!S.cfg.waitlists || Array.isArray(S.cfg.waitlists)) { S.cfg.waitlists = {}; } return { id: '', name: tr('Any practitioner'), waitlists: S.cfg.waitlists }; }
	function waitOwner(id) { return id === ANY ? practice() : pract(id); }
	function listByKey(key) { for (var i = 0; i < S.lists.length; i++) { if (S.lists[i].key === key) { return S.lists[i]; } } return null; }
	/**
	 * The one waiting list of the practice (a task list, VTODO); created on demand. Whom an entry waits for is
	 * X-VISITPLAN-PRACTITIONER in the entry; without it the person takes any practitioner.
	 */
	function waitList(create) {
		var key = S.cfg.waitlist || '', list = key ? listByKey(key) : null;
		if (list) {
			if (!list.writable && create) { return Promise.reject(new Error(tr('The waiting list "{name}" is read-only for you.', { name: list.displayname }))); }
			return Promise.resolve(list);
		}
		if (key && !create) { return Promise.resolve(null); }
		if (key && !ownKey(key)) { return Promise.reject(new Error(tr('The waiting list is not available to you. Ask its owner to share it with you.'))); }
		if (!create) { return Promise.resolve(null); }
		var uri = 'visitplan-waitlist-' + rnd(4);
		return D.makeCalendar(uri, tr('Waiting list'), '#F5DEB3', 'VTODO').then(function () { return D.listCalendars('VTODO'); }).then(function (lists) {
			S.lists = lists; var made = listByKey(S.uid + '/' + uri);
			if (!made) { throw new Error(tr('The new waiting list could not be found after creating it.')); }
			S.cfg.waitlist = made.key; return save(true).then(function () { return made; });
		});
	}
	/** Create the waiting list if it is missing, e.g. when rolling out, so that services find it before the first person is added. Never fails: a problem is returned. */
	function ensureWaitList() {
		return D.listCalendars('VTODO').then(function (l) { S.lists = l; }, function () { S.lists = S.lists || []; })
			.then(function () { return waitList(true); }).then(function () { return { failed: [] }; }, function (e) { return { failed: [e && e.message || String(e)] }; });
	}
	function oldLists() {
		var out = [];
		S.cfg.practitioners.concat([practice()]).forEach(function (p) { Object.keys(p.waitlists || {}).forEach(function (y) { var l = listByKey(p.waitlists[y]); if (l && out.indexOf(l) < 0) { out.push(l); } }); });
		return out;
	}
	function createList() {
		var had = !!listByKey(S.cfg.waitlist || '');
		return ensureWaitList().then(function (r) {
			if (r.failed.length) { note(r.failed.join(' '), 'error'); return; }
			note(had ? tr('The waiting list is already there.') : tr('The waiting list was created. Share it in Nextcloud with everyone who needs it, like the calendars.'), 'ok');
		});
	}
	/**
	 * Every entry of the waiting list, and of the lists of earlier versions (marked `oldList`); an entry that was
	 * merged into the waiting list keeps its UID there and is taken from there. Lists the user cannot see are left out.
	 */
	function loadWaiters() {
		var out = [];
		function read(list, isOld, again) {
			return D.queryTodos(list.href).then(function (res) {
				var got = [], dirty = [];
				res.forEach(function (r) { var w = C.todoToObj(C.parseIcs(r.ics, 'VTODO')[0]); if (w) { w.href = r.href; w.etag = r.etag; w.oldList = isOld; got.push(w); if (w.dirty && list.writable) { dirty.push(w); } } });
				if (!dirty.length || again) { out = out.concat(got); return; }
				// entries of earlier versions get the current title, then the list is read again for fresh ETags;
				// a conflict with another writer is left for the next time
				return dirty.reduce(function (c, w) { return c.then(function () { return putWaiter(w, {}).catch(function () {}); }); }, Promise.resolve()).then(function () { return read(list, isOld, true); });
			});
		}
		return waitList(false).then(function (main) {
			var chain = main ? read(main, false, false) : Promise.resolve();
			oldLists().forEach(function (l) { chain = chain.then(function () { return read(l, true, false); }); });
			return chain.then(function () { var seen = {}; return out.filter(function (w) { if (seen[w.uid]) { return false; } seen[w.uid] = true; return true; }); });
		});
	}
	/**
	 * Open entries of the lists of earlier versions go into the one waiting list, with the same UID and everything
	 * they carry (added date, declined slots, a running offer). The old entry is closed with X-VISITPLAN-MOVED; nothing is deleted.
	 */
	function mergeOldLists() {
		var olds = (S.wl.rows || []).filter(function (w) { return w.oldList && (w.status === 'wait' || w.status === 'offered'); });
		if (!olds.length) { return Promise.resolve(); }
		return waitList(true).then(function (main) {
			return runJobs(olds.map(function (w) {
				return function () {
					var nw = Object.assign({}, w, { extra: (w.extra || []).slice() }); delete nw.href; delete nw.etag; delete nw.oldList;
					return D.createEvent(main.href, w.uid, C.buildTodo(nw, new Date(nowMs()))).then(function () { return putWaiter(w, { status: 'gone', moved: w.uid }); });
				};
			}), tr('Merging the waiting lists'));
		}).then(function () { return logAdd('waitMerge', { n: olds.length }); }).then(loadWaitTab)
			.then(function () { note(tr('{n} entries are now on the one waiting list. The old lists can be deleted in the Tasks app once no service writes to them any more.', { n: olds.length }), 'ok'); });
	}
	function putWaiter(w, changes) { return D.updateEvent(w.href, w.etag, C.buildTodo(Object.assign({}, w, changes), new Date(nowMs()))); }
	function waiterState(w) {
		if (w.status === 'offered') { return tr('offered until {time}', { time: w.offerUntil ? fmtStamp(w.offerUntil) : '?' }); }
		return w.status === 'booked' ? tr('booked') : w.status === 'gone' ? tr('no longer wanted') : tr('waiting');
	}
	function fmtStamp(d) { var z = C.utcToZoned(d, tz()); return fmtDate(z.date) + ' ' + C.fromMin(z.min); }
	/** Entries whose latest date has passed while they still wait leave the list, as with "Remove" (closed, not deleted). */
	function expireWaiters(rows) {
		var old = rows.filter(function (w) { return w.status === 'wait' && C.isDate(w.to) && w.to < today(); });
		if (!old.length) { return rows; }
		var n = 0;
		return runJobs(old.map(function (w) { return function () { return putWaiter(w, { status: 'gone' }).then(function () { w.status = 'gone'; n++; }, function () {}); }; }), tr('Closing expired entries'))
			.then(function () { return n ? logAdd('waitExpire', { n: n }) : null; }).then(function () { return rows; });
	}
	function loadWaitTab() {
		var W = S.wl, pid = W.practId;
		return loadWaiters().then(expireWaiters).then(function (rows) {
			if (W.practId !== pid) { return; } // another practitioner was chosen meanwhile
			W.oldOpen = rows.filter(function (w) { return w.oldList && (w.status === 'wait' || w.status === 'offered'); }).length;
			if (pid !== ALL) { rows = rows.filter(function (w) { return (w.practId || '') === (pid === ANY ? '' : pid); }); }
			W.failed = false; W.rows = rows.sort(function (a, b) { return (a.status === 'wait' || a.status === 'offered' ? 0 : 1) - (b.status === 'wait' || b.status === 'offered' ? 0 : 1) || (a.urgent === b.urgent ? 0 : a.urgent ? -1 : 1) || ((a.created ? a.created.getTime() : 0) - (b.created ? b.created.getTime() : 0)); });
			render();
		});
	}
	/** Someone of the waiting list already: the open entry of the same person, read fresh. */
	function findDuplicate(w) { return loadWaiters().then(function (rows) { return C.duplicateWaiter(w, rows); }); }
	function dupText(d) { return tr('{person} is already on the waiting list (added on {date}, {list}).', { person: C.fullName(d), date: fmtDate(C.ymd(d.created.getFullYear(), d.created.getMonth() + 1, d.created.getDate())), list: waitName(d.practId) }); }
	/** A patient whose appointment the practice cancels goes on the waiting list: urgent, same practitioner and type, from today until four weeks after the old date. */
	function waiterFromSlot(r) {
		var until = C.addDays(r.date > today() ? r.date : today(), 28);
		return { uid: 'vpw-' + rnd(8), status: 'wait', practId: r.practId, typeCode: r.typeCode, from: today(), to: until, urgent: true, created: new Date(nowMs()), person: r.person || '', firstName: r.firstName || '',
			phone: r.phone || '', email: r.email || '', note: tr('Appointment on {date} at {time} cancelled by the practice', { date: fmtDate(r.date), time: C.fromMin(r.startMin) }), viaMail: false, viaSms: false, declined: [], by: S.uid || '' };
	}
	function slotsToWaitlist(rows) {
		rows = rows.filter(function (r) { return (r.state === 'cancel' || r.state === 'cancelled') && (r.person || r.firstName); });
		if (!rows.length) { return Promise.resolve(); }
		var added = 0, had = 0;
		return Promise.all([waitList(true), loadWaiters()]).then(function (x) {
			var list = x[0], open = x[1];
			return runJobs(rows.map(function (r) {
				return function () {
					var w = waiterFromSlot(r);
					if (C.duplicateWaiter(w, open)) { had++; return Promise.resolve(); }
					return D.createEvent(list.href, w.uid, C.buildTodo(w, new Date(nowMs()))).then(function () { added++; open.push(w); });
				};
			}), tr('Putting on the waiting list'));
		}).then(function () { return added ? logAdd('waitFromCancel', { n: added }) : null; })
			.then(function () { note(tr('{n} put on the waiting list as urgent.', { n: added }) + (had ? ' ' + tr('{n} were on it already.', { n: had }) : ''), 'ok'); });
	}
	function addWaiter() {
		var W = S.wl, f = W.form, p = f.practId ? waitOwner(f.practId) : null, t = C.byId(S.cfg.types, f.typeId);
		var miss = [[f.person.trim(), tr('Name')], [f.firstName.trim(), tr('First name')], [f.phone.trim(), tr('Phone')]].filter(function (x) { return !x[0]; }).map(function (x) { return x[1]; });
		if (miss.length) { note(tr('Please fill in: {fields}.', { fields: miss.join(', ') }), 'error'); return Promise.resolve(); }
		if (!p) { note(tr('Please choose a practitioner.'), 'error'); return Promise.resolve(); }
		if (!t) { note(tr('Please choose an appointment type.'), 'error'); return Promise.resolve(); }
		if (f.practId !== ANY && !offers(pract(f.practId), t.id)) { note(tr('{name} does not offer this appointment type. Choose another one, or assign it in the Practitioners tab.', { name: pract(f.practId).name }), 'error'); return Promise.resolve(); }
		if (!C.isDate(f.from) || !C.isDate(f.to)) { note(tr('Please enter a start and an end date.'), 'error'); return Promise.resolve(); }
		if (f.to < f.from) { note(tr('The end date is before the start date.'), 'error'); return Promise.resolve(); }
		var w = { uid: 'vpw-' + rnd(8), status: 'wait', practId: p.id, typeCode: t.code, from: f.from, to: f.to, urgent: !!f.urgent, created: new Date(nowMs()), person: f.person.trim(), firstName: f.firstName.trim(),
			phone: f.phone.trim(), email: f.email.trim(), note: f.note.trim(), viaMail: !!f.viaMail, viaSms: !!f.viaSms, declined: [], by: S.uid || '' };
		return findDuplicate(w).then(function (d) {
			if (d) { note(dupText(d), 'error'); return; }
			return waitList(true).then(function (list) { return D.createEvent(list.href, w.uid, C.buildTodo(w, new Date(nowMs()))); })
			.then(function () { W.form = waitForm(f.practId); note(tr('Added to the waiting list.'), 'ok'); return logAdd('waitAdd', { code: t.code, name: p.name }); }).then(loadWaitTab);
		});
	}
	/** Name of the list a person waits on, as the reception says it: a practitioner, or "Any practitioner". */
	function waitName(practId) { var p = practId ? pract(practId) : null; return practId ? (p ? p.name : practId) : tr('Any practitioner'); }
	/** Another practitioner, or any practitioner, for someone waiting: only X-VISITPLAN-PRACTITIONER of the entry changes. No question first; "Undo" stays for 30 seconds. */
	function moveWaiter(w, toId) {
		toId = toId || '';
		if ((w.practId || '') === toId || w.status !== 'wait') { return Promise.resolve(); }
		var from = w.practId || '';
		return putWaiter(w, { practId: toId })
			.then(function () { return logAdd('waitMove', { code: w.typeCode, from: waitName(from), name: waitName(toId) }); })
			.then(function () { if (S.wl.found && S.wl.found.uid === w.uid) { S.wl.found = null; } return loadWaitTab(); })
			.then(function () { note(tr('{person} is now on the list "{name}".', { person: C.fullName(w), name: waitName(toId) }), 'light', { label: tr('Undo'), run: function () { guard(undoMove(w.uid, from, toId)); } }); });
	}
	/** Back to the practitioner before, if nobody changed the entry since. */
	function undoMove(uid, from, to) {
		return loadWaiters().then(function (rows) {
			var cur = rows.filter(function (r) { return r.uid === uid; })[0];
			if (!cur || cur.status !== 'wait' || (cur.practId || '') !== to) { throw new Error(tr('This can no longer be undone: the entry was changed in the meantime.')); }
			return putWaiter(cur, { practId: from }).then(function () { return logAdd('waitMove', { code: cur.typeCode, from: waitName(to), name: waitName(from) }); })
				.then(loadWaitTab).then(function () { note(tr('{person} is back on the list "{name}".', { person: C.fullName(cur), name: waitName(from) }), 'light'); });
		});
	}
	/** The type in the form must be one the chosen practitioner offers; otherwise the first of theirs. */
	function fitFormType(f) { var list = typesOf(f.practId && f.practId !== ANY ? pract(f.practId) : null); if (!C.byId(list, f.typeId)) { f.typeId = list.length ? list[0].id : ''; } }
	/** An empty form; the practitioner is kept from the last entry or the filter, never guessed. */
	function waitForm(practId) { var t = S.cfg && S.cfg.types[0], f = { practId: practId && practId !== ALL ? practId : '', person: '', firstName: '', phone: '', email: '', note: '', typeId: t ? t.id : '', from: today(), to: '', urgent: false, viaMail: false, viaSms: false }; if (S.cfg) { fitFormType(f); } return f; }
	/**
	 * "Find a slot" in the waiting list: the free slots this person could get, also slots that were never booked.
	 * Bound to a practitioner: their slots over the whole period, the others' only within 72 hours.
	 */
	function findSlots(w) {
		var W = S.wl, now = nowMs(), from = w.from && w.from > today() ? w.from : today(), to = w.to || C.addDays(from, 60), soon = C.addDays(today(), 3), all = [], chain = Promise.resolve();
		W.found = { uid: w.uid, rows: null }; note('');
		if (to < from) { W.found.rows = []; render(); return Promise.resolve(); }
		checkRange(from, to); progress(tr('Reading the calendar …'));
		S.cfg.practitioners.forEach(function (p) {
			var b = !w.practId || w.practId === p.id ? to : (soon < to ? soon : to);
			if (b < from) { return; }
			chain = chain.then(function () { return loadEvents(p, from, b, false); }).then(function (events) { all = all.concat(mySlots(events, p)); });
		});
		return chain.then(function () { progress(''); W.found = { uid: w.uid, rows: C.slotsForWaiter(w, all, now) }; render(); }, function (e) { progress(''); W.found = null; throw e; });
	}
	/** A one-off resource of the slot's type in use by another booking at the same time: ask before going on. */
	function resourceOk(r) {
		var rt = typeByCode(r.typeCode), res = rt && rt.resource;
		if (!res) { return Promise.resolve(true); }
		return resourceClashes(r, {}, res).then(function (cl) { return !cl.length || root.confirm(tr('"{res}" is already in use at that time: {list}. Book anyway?', { res: res, list: cl.join(', ') })); });
	}
	function personOf(w) { return { state: 'booked', person: w.person, firstName: w.firstName, phone: w.phone, email: w.email, sms: false }; }
	/** Hold a slot found for this person and offer it, as "Offer" in the slot list does. */
	function offerFound(w, r) {
		var until = C.offerDeadline(r.start, nowMs());
		if (!root.confirm(tr('Hold this slot for {name} and offer it? The answer is due by {time}.', { name: C.fullName(w), time: fmtStamp(until) }))) { return Promise.resolve(); }
		return resourceOk(r).then(function (ok) {
			if (!ok) { return; }
			return putSlot(r, Object.assign(personOf(w), { note: C.reservedNote(until, tz()) }))
				.then(function () { return putWaiter(w, { status: 'offered', offer: r.uid, offerUntil: until }); })
				.then(function () { return logAdd('offer', slotInfo(r)); })
				.then(function () { S.wl.found = null; return loadWaitTab(); })
				.then(function () { note(tr('The slot is held for {name} until {time}. Set the answer in the slot list.', { name: C.fullName(w), time: fmtStamp(until) }), 'ok'); });
		});
	}
	/** The person said yes on the phone or at the desk: book the slot at once, no offer. */
	function bookFound(w, r) {
		if (!root.confirm(tr('Book {name} for {date} at {time}?', { name: C.fullName(w), date: fmtDate(r.date), time: C.fromMin(r.startMin) }))) { return Promise.resolve(); }
		return resourceOk(r).then(function (ok) {
			if (!ok) { return; }
			return putSlot(r, Object.assign(personOf(w), { note: '' }))
				.then(function () { return putWaiter(w, { status: 'booked', booked: r.uid, offer: '', offerUntil: null }); })
				.then(function () { return logAdd('waitBook', slotInfo(r)); })
				.then(function () { S.wl.found = null; return loadWaitTab(); })
				.then(function () { note(tr('{name} is booked for {date} at {time}.', { name: C.fullName(w), date: fmtDate(r.date), time: C.fromMin(r.startMin) }), 'ok'); });
		});
	}
	function foundCard(w) {
		var F = S.wl.found, max = 30, rows = F.rows.slice(0, max);
		var kids = [el('h3', {}, tr('Free slots for {name}', { name: C.fullName(w) }))];
		if (!rows.length) { kids.push(el('p', { class: 'vp-hint' }, tr('No free slot fits the type and the wished period.'))); } else {
			kids.push(el('p', { class: 'vp-hint' }, tr('Offer: the slot is held and the person is asked. Book: the person has already said yes.') + (F.rows.length > max ? ' ' + tr('The first {n} of {total} are shown.', { n: max, total: F.rows.length }) : '')));
			kids.push(el('table', { class: 'vp-table vp-cards', id: 'vp-found' }, [el('thead', {}, el('tr', {}, [tr('Date'), tr('Time'), tr('Type'), tr('Practitioner'), ''].map(function (h) { return el('th', {}, h); }))),
				el('tbody', {}, rows.map(function (r) {
					var t = typeByCode(r.typeCode), p = pract(r.practId);
					return el('tr', {}, [el('td', {}, fmtDate(r.date)), el('td', {}, C.fromMin(r.startMin) + '–' + C.fromMin(r.endMin)), el('td', {}, badge(r.typeCode, t && t.color)),
						el('td', { class: 'vp-c-wide' }, p ? p.name : ''),
						el('td', { class: 'vp-actions' }, [button(tr('Offer'), function () { guard(offerFound(w, r)); }, 'primary'), button(tr('Book'), function () { guard(bookFound(w, r)); })])]);
				}))]));
		}
		kids.push(el('div', { class: 'vp-row vp-end' }, [button(tr('Close'), function () { S.wl.found = null; render(); })]));
		return el('div', { class: 'vp-card', id: 'vp-found-card' }, kids);
	}
	/** The waiting list is read as soon as the tab is shown or another practitioner is chosen; no click needed. A failed read is not repeated on its own. */
	function autoLoadWait() {
		var W = S.wl;
		if (W.rows || W.loading || W.failed) { return; }
		W.loading = true;
		guard(loadWaitTab().then(function () { W.loading = false; if (!W.rows) { render(); } }, function (e) { W.loading = false; W.failed = true; render(); throw e; }));
	}
	/** Practitioners a waiting person can be moved to: those offering the type, any practitioner, and where they are now. */
	function moveChoices(w) {
		var t = typeByCode(w.typeCode), out = S.cfg.practitioners.filter(function (p) { return p.id === w.practId || !t || offers(p, t.id); }).map(function (p) { return [p.id, p.name]; });
		if (w.practId && !pract(w.practId)) { out.push([w.practId, tr('Removed practitioner')]); }
		return out.concat([[ANY, tr('Any practitioner')]]);
	}
	/** Why an entry cannot fit any slot: its practitioner is gone or does not offer its type (any more). */
	function waiterProblem(w) {
		if (w.status !== 'wait' && w.status !== 'offered') { return ''; }
		var t = typeByCode(w.typeCode);
		if (!t) { return tr('The appointment type {code} no longer exists.', { code: w.typeCode }); }
		if (!w.practId) { return ''; }
		var p = pract(w.practId);
		if (!p) { return tr('This practitioner was removed. Choose another one.'); }
		return offers(p, t.id) ? '' : tr('{name} does not offer {code}. Choose another practitioner.', { name: p.name, code: t.code });
	}
	function tabWaitlist() {
		var W = S.wl, ps = S.cfg.practitioners;
		if (!ps.length) { return el('div', { class: 'vp-card' }, el('p', {}, tr('Add a practitioner first.'))); }
		if (W.practId !== ALL && !waitOwner(W.practId)) { W.practId = ALL; W.rows = null; }
		if (!W.form) { W.form = waitForm(W.practId); }
		var choices = ps.map(function (x) { return [x.id, x.name]; }), all = W.practId === ALL;
		var f = W.form, kids = [el('p', { class: 'vp-hint' }, tr('People waiting for an earlier slot. When a patient cancels, the slot list shows who fits; the slot is offered to them only after you press "Offer". With "Find a slot" you can offer or book a free slot for one person right away.')),
			el('div', { class: 'vp-row' }, [field(tr('Show'), select([[ALL, tr('All')]].concat(choices, [[ANY, tr('No preferred practitioner')]]), W.practId, function (v) { W.practId = v; W.rows = null; W.failed = false; if (v !== ALL) { W.form.practId = v; fitFormType(W.form); } render(); }, { id: 'vp-wl-pract' })),
				button(tr('Show waiting list'), function () { guard(loadWaitTab()); }, 'primary'),
				button(tr('Create the list'), function () { guard(createList()); }),
				el('label', { class: 'vp-check' }, [input('checkbox', W.showDone, function (v) { W.showDone = v; render(); }), tr('Also show finished entries')])])];
		autoLoadWait();
		if (W.oldOpen && W.practId === ALL && W.rows) {
			kids.push(el('div', { class: 'vp-row', id: 'vp-wl-old' }, [el('p', { class: 'vp-hint' }, tr('{n} people still wait on the lists of earlier versions. Merge them into the one waiting list.', { n: W.oldOpen })),
				button(tr('Merge lists'), function () { guard(mergeOldLists()); })]));
		}
		if (!W.rows && W.loading) { kids.push(el('p', { class: 'vp-hint' }, tr('Reading the waiting list \u2026'))); }
		if (W.rows) {
			var rows = W.rows.filter(function (w) { return W.showDone || w.status === 'wait' || w.status === 'offered'; });
			kids.push(rows.length ? el('table', { class: 'vp-table vp-cards' }, [el('thead', {}, el('tr', {}, [tr('Added'), tr('Person'), tr('Practitioner'), tr('Type'), tr('Wished period'), tr('Offer by'), tr('State'), ''].filter(function (h) { return h !== null; }).map(function (h) { return el('th', {}, h); }))),
				el('tbody', {}, rows.map(function (w) {
					var t = typeByCode(w.typeCode), via = [w.viaMail ? tr('email') : null, w.viaSms ? tr('SMS') : null, tr('phone')].filter(Boolean).join(', '), acts = [];
					if (w.status === 'wait') {
						acts.push(button(tr('Find a slot'), function () { guard(findSlots(w)); }, 'primary'));
						acts.push(button(w.urgent ? tr('Not urgent') : tr('Urgent'), function () { guard(putWaiter(w, { urgent: !w.urgent }).then(loadWaitTab)); }));
						acts.push(button(tr('Remove'), function () { if (root.confirm(tr('Take {name} off the waiting list?', { name: C.fullName(w) }))) { guard(putWaiter(w, { status: 'gone' }).then(function () { return logAdd('waitRemove', { code: w.typeCode, name: pract(w.practId) ? pract(w.practId).name : '' }); }).then(loadWaitTab)); } }));
					}
					return el('tr', { class: w.urgent && w.status === 'wait' ? 'vp-urgent' : '' }, [el('td', {}, w.created ? fmtDate(C.utcToZoned(w.created, tz()).date) : ''),
						el('td', { class: 'vp-c-wide' }, [C.fullName(w), w.urgent ? [' ', el('span', { class: 'vp-warn' }, tr('urgent'))] : null, el('div', { class: 'vp-hint' }, [w.phone, w.email].filter(Boolean).join(' · ')), w.note ? el('div', { class: 'vp-hint' }, w.note) : null, waiterProblem(w) ? el('div', { class: 'vp-warn vp-wl-problem' }, waiterProblem(w)) : null]),
						el('td', {}, w.status === 'wait' ? select(moveChoices(w), w.practId || ANY, function (v) { guard(moveWaiter(w, v === ANY ? '' : v)); }, { 'aria-label': tr('Practitioner'), class: 'vp-wl-move' })
							: (w.practId ? waitName(w.practId) : tr('any'))),
						el('td', {}, badge(w.typeCode, t && t.color)), el('td', {}, (w.from ? fmtDate(w.from) : '') + ' – ' + (w.to ? fmtDate(w.to) : '')), el('td', {}, via), el('td', {}, waiterState(w)), el('td', { class: 'vp-actions' }, acts)]);
				}))]) : el('p', { class: 'vp-hint' }, tr('Nobody is waiting.')));
		}
		var form = el('div', { class: 'vp-card' }, [el('h3', {}, tr('Add to the waiting list')),
			el('div', { class: 'vp-row' }, [field(tr('Practitioner') + ' *', select([['', tr('\u2013 please choose \u2013')]].concat(choices, [[ANY, tr('Any practitioner')]]), f.practId, function (v) { f.practId = v; fitFormType(f); render(); }, { id: 'vp-wl-for' }))]),
			el('div', { class: 'vp-row' }, [field(tr('Name') + ' *', input('text', f.person, function (v) { f.person = v; }, { id: 'vp-wl-person', autocomplete: 'off' })),
				field(tr('First name') + ' *', input('text', f.firstName, function (v) { f.firstName = v; }, { id: 'vp-wl-first', autocomplete: 'off' })),
				field(tr('Phone') + ' *', input('tel', f.phone, function (v) { f.phone = v; }, { id: 'vp-wl-phone', autocomplete: 'off' })),
				field(tr('Email (optional)'), input('email', f.email, function (v) { f.email = v; }, { id: 'vp-wl-email', autocomplete: 'off' }))]),
			el('div', { class: 'vp-row' }, [field(tr('Appointment type'), select(typeChoices(f.practId && f.practId !== ANY ? pract(f.practId) : null, '', function (t) { return t.code + ' – ' + t.name; }), f.typeId, function (v) { f.typeId = v; }, { id: 'vp-wl-type' })),
				field(tr('Earliest'), input('date', f.from, function (v) { f.from = v; }, { id: 'vp-wl-from' })), field(tr('Latest'), input('date', f.to, function (v) { f.to = v; }, { id: 'vp-wl-to' })),
				el('label', { class: 'vp-check' }, [input('checkbox', f.urgent, function (v) { f.urgent = v; }, { id: 'vp-wl-urgent' }), tr('Urgent')])]),
			el('div', { class: 'vp-row' }, [el('label', { class: 'vp-check' }, [input('checkbox', f.viaMail, function (v) { f.viaMail = v; }, { id: 'vp-wl-mail' }), tr('May be offered a slot by email')]),
				el('label', { class: 'vp-check' }, [input('checkbox', f.viaSms, function (v) { f.viaSms = v; }, { id: 'vp-wl-sms' }), tr('May be offered a slot by SMS')])]),
			field(tr('Remark (optional)'), input('text', f.note, function (v) { f.note = v; }, { id: 'vp-wl-note', autocomplete: 'off' }), 'vp-wide'),
			el('p', { class: 'vp-hint' }, tr('* Required. Without email or SMS the practice calls.')),
			el('div', { class: 'vp-row vp-end' }, [button(tr('Add'), function () { guard(addWaiter()); }, 'primary')])]);
		var found = W.found && W.found.rows && (W.rows || []).filter(function (w) { return w.uid === W.found.uid && w.status === 'wait'; })[0];
		return [el('div', { class: 'vp-card' }, kids), found ? foundCard(found) : null, form];
	}
	/** In the slot list: who fits a slot a patient gave back, and the state of an offer that holds a slot. */
	function waitInfo(r) {
		var F = S.slots, ws = F.waiters || [], out = { hint: null, acts: [] };
		var held = ws.filter(function (w) { return w.status === 'offered' && w.offer === r.uid; })[0];
		if (held && C.hasPerson(r.state)) {
			var past = held.offerUntil && held.offerUntil.getTime() < nowMs(), soon = r.start.getTime() - nowMs() < 24 * 3600000;
			out.hint = el('div', { class: past ? 'vp-warn' : 'vp-hint' }, [past ? tr('Offer to the waiting list expired') : tr('Offered from the waiting list until {time}', { time: held.offerUntil ? fmtStamp(held.offerUntil) : '?' }),
				soon && !past ? el('div', { class: 'vp-warn' }, tr('Call the person: {phone}', { phone: held.phone || '?' })) : null]);
			out.acts.push(button(tr('Accepted'), function () { act(putSlot(r, { note: '' }).then(function () { return putWaiter(held, { status: 'booked', booked: r.uid, offer: '', offerUntil: null }); }), 'offerAccepted', r); }, 'primary'));
			out.acts.push(button(tr('Declined'), function () { act(putSlot(r, FREE).then(function () { return putWaiter(held, { status: 'wait', offer: '', offerUntil: null, declined: held.declined.concat([r.uid]) }); }), 'offerDeclined', r); }));
			return out;
		}
		if (r.state !== 'free' || !r.freed || !removable(r)) { return out; }
		var fits = C.matchWaiters(r, ws, nowMs()), w = fits[0];
		if (!w) { return out; }
		var until = C.offerDeadline(r.start, nowMs());
		out.hint = el('div', { class: 'vp-hint' }, tr('{n} on the waiting list fit. Next: {name}', { n: fits.length, name: C.fullName(w) }));
		out.acts.push(button(tr('Offer'), function () {
			if (!root.confirm(tr('Hold this slot for {name} and offer it? The answer is due by {time}.', { name: C.fullName(w), time: fmtStamp(until) }))) { return; }
			act(putSlot(r, { state: 'booked', person: w.person, firstName: w.firstName, phone: w.phone, email: w.email, sms: false, note: C.reservedNote(until, tz()) })
				.then(function () { return putWaiter(w, { status: 'offered', offer: r.uid, offerUntil: until }); }), 'offer', r);
		}, 'primary'));
		return out;
	}

	// ---------- tab: settings ----------
	function tabSettings() {
		var s = S.cfg.settings, regions = C.REGIONS[s.country] || [];
		if (!regions.some(function (r) { return r[0] === s.region; })) { s.region = regions.length ? regions[0][0] : ''; }
		var hs = C.holidaysFor(S.setYear, s), bridges = C.bridgeDays(S.setYear, s), closed = {}; s.closedDays.forEach(function (c) { closed[c.date] = c; });
		var card1 = el('div', { class: 'vp-card' }, [el('h3', {}, tr('Location')), el('div', { class: 'vp-row' }, [
			field(tr('Country'), select([['DE', 'Deutschland'], ['AT', 'Österreich'], ['CH', 'Schweiz']], s.country, function (v) { s.country = v; s.holidayOverrides = {}; render(); })),
			regions.length > 1 ? field(s.country === 'CH' ? tr('Canton') : tr('Federal state'), select(regions, s.region, function (v) { s.region = v; s.holidayOverrides = {}; render(); })) : null,
			field(tr('Time zone'), input('text', s.tz, function (v) { try { C.tzOffsetMin(v, new Date()); s.tz = v; } catch (e) { note(tr('Unknown time zone.'), 'error'); render(); } })),
			el('label', { class: 'vp-check' }, [input('checkbox', s.noteInTitle, function (v) { s.noteInTitle = v; }), tr('Show the remark in the title of booked slots')]),
			el('label', { class: 'vp-check' }, [input('checkbox', s.serverSync !== false, function (v) { s.serverSync = v; }), tr('Update a slot at once when someone changes it in the Calendar app')]),
			field(tr('Tell patients about a delay from (minutes)'), input('number', String(s.delayNoticeFrom), function (v) { s.delayNoticeFrom = Math.max(0, parseInt(v, 10) || 0); }, { min: '0', size: '4', id: 'vp-delay-from' }))]),
			el('h3', {}, tr('Slots that do not take place')),
			el('p', { class: 'vp-hint' }, tr('These slots stay in the calendar. The word in front of the title and the colour show what happened.')),
			el('table', { class: 'vp-table vp-states' }, [el('thead', {}, el('tr', {}, [tr('What happened'), tr('Word in front of the title'), tr('Colour'), tr('Looks like this')].map(function (h) { return el('th', {}, h); }))),
				el('tbody', {}, [['offPrefix', 'offColor', tr('A free slot is dropped'), C.DISPLAY.offPrefix, ''], ['cancelPrefix', 'cancelColor', tr('A booked slot has to be cancelled'), 'ABSAGEN', ': Erika Muster'], ['donePrefix', 'doneColor', tr('A booked slot was cancelled'), C.DISPLAY.donePrefix, ': Erika Muster']].map(function (r) {
					var hex = C.isHex(s[r[1]]) ? s[r[1]] : C.DISPLAY[r[1]], code = S.cfg.types.length ? S.cfg.types[0].code : 'KG';
					return el('tr', {}, [el('td', {}, r[2]), el('td', {}, input('text', s[r[0]] || r[3], function (v) { s[r[0]] = v.trim() || r[3]; render(); }, { 'aria-label': r[2] + ': ' + tr('Word in front of the title') })),
						el('td', {}, stateColor(r[1], r[2])), el('td', {}, el('span', { class: 'vp-badge vp-state-sample', style: 'background:' + hex + ';color:' + C.textColorFor(hex) }, (s[r[0]] || r[3]) + ' \u00B7 ' + code + r[4]))]);
				}))]),
			s.country === 'CH' ? el('p', { class: 'vp-warn' }, tr('Swiss holidays differ by canton and partly by municipality. Please check the list below for your canton and switch days on or off.')) : null,
			button(tr('Save'), function () { guard(save()); }, 'primary')]);
		var hrows = hs.map(function (h) {
			return el('tr', {}, [el('td', {}, input('checkbox', h.active, function (v) { if (v === h.byDefault) { delete s.holidayOverrides[h.key]; } else { s.holidayOverrides[h.key] = v; } render(); }, { 'aria-label': tr(h.name) })),
				el('td', {}, fmtDate(h.date)), el('td', {}, tr(h.name) + (h.byDefault ? '' : ' (' + tr('not everywhere in this region') + ')'))]);
		});
		var brows = bridges.map(function (b) {
			return el('tr', {}, [el('td', {}, input('checkbox', !!closed[b.date], function (v) { s.closedDays = s.closedDays.filter(function (c) { return c.date !== b.date; }); if (v) { s.closedDays.push({ date: b.date, label: tr('Bridge day') }); } render(); }, { 'aria-label': tr('Closed') })),
				el('td', {}, fmtDate(b.date)), el('td', {}, tr('Bridge day next to {holiday}', { holiday: tr(b.holiday) }))]);
		});
		var bridgeDates = {}; bridges.forEach(function (b) { bridgeDates[b.date] = 1; });
		var extra = s.closedDays.filter(function (c) { return !bridgeDates[c.date] && C.parseYmd(c.date).y === S.setYear; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
		var nd = { date: '', label: '' };
		var card2 = el('div', { class: 'vp-card' }, [el('div', { class: 'vp-row' }, [el('h3', {}, tr('Public holidays and closed days {year}', { year: S.setYear })),
			button('‹ ' + (S.setYear - 1), function () { S.setYear--; render(); }), button((S.setYear + 1) + ' ›', function () { S.setYear++; render(); })]),
			el('p', { class: 'vp-hint' }, tr('Ticked days are left out when rolling out. The choice of holidays applies to every year.')),
			el('table', { class: 'vp-table' }, el('tbody', {}, hrows)),
			el('h3', {}, tr('Bridge days')), bridges.length ? el('table', { class: 'vp-table' }, el('tbody', {}, brows)) : el('p', { class: 'vp-hint' }, tr('No bridge days in this year.')),
			el('h3', {}, tr('Other closed days')),
			extra.length ? el('table', { class: 'vp-table' }, el('tbody', {}, extra.map(function (c) { return el('tr', {}, [el('td', {}, fmtDate(c.date)), el('td', {}, c.label || ''), el('td', { class: 'vp-actions' }, button(tr('Remove'), function () { s.closedDays = s.closedDays.filter(function (x) { return x !== c; }); render(); }))]); }))) : null,
			el('div', { class: 'vp-row' }, [field(tr('Date'), input('date', '', function (v) { nd.date = v; })), field(tr('Label (optional)'), input('text', '', function (v) { nd.label = v; })),
				button(tr('Add closed day'), function () { if (!C.isDate(nd.date)) { note(tr('Please enter a date.'), 'error'); return; } s.closedDays = s.closedDays.filter(function (c) { return c.date !== nd.date; }); s.closedDays.push({ date: nd.date, label: nd.label.trim() || tr('Closed') }); S.setYear = C.parseYmd(nd.date).y; render(); })]),
			button(tr('Save'), function () { guard(save()); }, 'primary')]);
		return [card1, card2];
	}

	// ---------- frame ----------
	var TABS = [['plan', 'Weekly pattern'], ['slots', 'Slots'], ['waitlist', 'Waiting list'], ['vacation', 'Vacation'], ['staffing', 'Reduced staffing'], ['types', 'Appointment types'], ['practitioners', 'Practitioners'], ['import', 'Import'], ['settings', 'Settings'], ['log', 'Log']];
	function render() {
		if (!rootEl) { return; }
		applyOptions();
		var content = S.tab === 'plan' ? tabPlan() : S.tab === 'slots' ? tabSlots() : S.tab === 'waitlist' ? tabWaitlist() : S.tab === 'vacation' ? tabVacation() : S.tab === 'staffing' ? tabStaffing() : S.tab === 'types' ? tabTypes() : S.tab === 'practitioners' ? tabPractitioners() : S.tab === 'import' ? tabImport() : S.tab === 'log' ? tabLog() : tabSettings();
		var nav = el('nav', { class: 'vp-tabs', 'aria-label': 'VisitPlan' }, TABS.map(function (t) { return el('button', { type: 'button', class: 'vp-tab' + (S.tab === t[0] ? ' vp-tab-active' : ''), 'aria-current': S.tab === t[0] ? 'page' : null, onclick: function () { S.tab = t[0]; if (t[0] === 'log') { S.log = null; } if (t[0] === 'waitlist') { S.wl.rows = null; S.wl.failed = false; } note(''); render(); } }, tr(t[1])); }));
		rootEl.textContent = '';
		rootEl.appendChild(el('div', { class: 'vp-app' }, [nav,
			el('div', { id: 'vp-note', class: 'vp-note' + (S.msg ? ' vp-note-' + S.msg.kind : ' vp-hidden'), role: 'status' }, noteKids()),
			el('div', { id: 'vp-progress', class: 'vp-progress' + (S.progress ? '' : ' vp-hidden') }, progressKids()), content, modal()]));
		if (S.modal) { var f = document.getElementById('vp-person'); if (f) { f.focus(); } }
	}
	function start() {
		rootEl = document.getElementById('visitplan-root'); if (!rootEl) { return; }
		rootEl.textContent = tr('Loading \u2026');
		return loadCfg().then(function () { D.init(S.uid); D.listCalendars('VTODO').then(function (l) { S.lists = l; }, function () { S.lists = []; }); return D.listCalendars().then(function (l) { S.cals = l; }, function (e) { S.msg = { text: tr('The calendars could not be read: {msg}', { msg: e.message }), kind: 'error' }; }); })
			.then(function () { render(); return autoRoll(); }, function (e) { rootEl.textContent = e.message; })
			.then(function () { return guard(openFromLink()); });
	}
	if (typeof document !== 'undefined') {
		if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }
		// a link to another slot while VisitPlan is open
		if (root.addEventListener) { root.addEventListener('hashchange', function () { if (S.cfg) { guard(openFromLink()); } }); }
	}
	VP.ui = { TABS: TABS, autoRoll: autoRoll, openFromLink: openFromLink, state: function () { return S; } };
})(typeof window !== 'undefined' ? window : globalThis);
