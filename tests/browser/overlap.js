// SPDX-License-Identifier: AGPL-3.0-or-later
// Two slots at the same time stand side by side in the calendar week.
const H = require('./server.js');
(async () => {
	const C = H.C, CAL = '/remote.php/dav/calendars/anna/cal1/';
	H.events[CAL + 'twin.ics'] = { etag: '"twin"', ics: C.buildIcs({ uid: 'twin', kind: 'slot', practId: 'p1', typeCode: 'AKUT', colorHex: '#FFB6C1', state: 'booked', person: 'Muster', firstName: 'Erika', start: C.zonedToUtc('2027-01-04', 485, 'Europe/Berlin'), end: C.zonedToUtc('2027-01-04', 505, 'Europe/Berlin') }, 'ABSAGEN') };
	const { browser, page } = await H.launch();
	await page.click('text=Calendar week'); await page.fill('#vp-week-date', '2027-01-04'); await page.dispatchEvent('#vp-week-date', 'change'); await page.waitForSelector('button.vp-slot');
	const twin = await page.locator('button[data-uid="twin"]').boundingBox(), first = await page.locator('[data-date="2027-01-04"] button.vp-slot').first().boundingBox();
	console.log('twin beside the first slot:', Math.round(twin.x) !== Math.round(first.x), '| widths', Math.round(first.width), Math.round(twin.width));
	await page.screenshot({ path: H.OUT + '/11-overlap.png' }); await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
