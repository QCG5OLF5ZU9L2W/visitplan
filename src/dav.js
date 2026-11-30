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
