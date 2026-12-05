// SPDX-License-Identifier: AGPL-3.0-or-later
// The slot list and the waiting list at phone width (390 px): cards instead of a wide table.
const H = require('./server.js');
(async () => {
	const { browser, page } = await H.launch(); page.on('dialog', d => d.accept());
	await page.setViewportSize({ width: 390, height: 1400 });
	await page.click('text=Slots'); await page.fill('input[type="date"] >> nth=0', '2027-01-04'); await page.fill('input[type="date"] >> nth=1', '2027-01-04');
	await page.click('button:has-text("Show slots")'); await page.waitForSelector('td.vp-actions');
	// book the first slot, so that a row with a person and its hints is shown too
	await page.click('button:has-text("Book") >> nth=0'); await page.fill('#vp-person', 'Muster'); await page.fill('#vp-first', 'Erika'); await page.fill('#vp-phone', '0151 5550101');
	await page.click('.vp-dialog button:has-text("Save")'); await page.waitForTimeout(400);
	const width = await page.evaluate(() => document.documentElement.scrollWidth), rows = await page.locator('table.vp-table tbody tr:not(.vp-dayrow)').count();
	const btn = await page.locator('table.vp-table td.vp-actions button >> nth=0').boundingBox(), row = await page.locator('table.vp-table tbody tr:not(.vp-dayrow) >> nth=0').boundingBox();
	console.log('page width', width, '(viewport 390) | card rows', rows, '| first button inside the screen:', !!btn && btn.x >= 0 && btn.x + btn.width <= 390, '| first row height', row && Math.round(row.height));
	await page.screenshot({ path: H.OUT + '/11-phone-slots.png', fullPage: false });
	await page.click('text=Waiting list'); await page.waitForTimeout(200); await page.screenshot({ path: H.OUT + '/12-phone-waitlist.png' });
	// "Find a slot": the stand-in server has no task lists, so the entry and the slots found are put into the state directly
	await page.click('text=Slots'); await page.click('button:has-text("Show slots")'); await page.waitForSelector('td.vp-actions');
	await page.evaluate(() => { window.vpFree = window.VisitPlan.ui.state().slots.rows.filter(r => r.state === 'free').slice(0, 4); });
	await page.click('text=Waiting list'); await page.waitForTimeout(300);
	await page.evaluate(() => { const S = window.VisitPlan.ui.state();
		S.wl.practId = 'p1'; S.wl.rows = [{ uid: 'w1', status: 'wait', practId: 'p1', typeCode: 'GYN', from: '2027-01-04', to: '2027-01-29', urgent: false, created: new Date(), person: 'Muster', firstName: 'Erika', phone: '0151 5550101', email: 'erika@example.org', note: '', viaMail: true, viaSms: false, declined: [] }];
		S.wl.found = { uid: 'w1', rows: window.vpFree }; });
	await page.click('text=Also show finished entries'); await page.waitForSelector('#vp-found'); // any click that draws the tab again
	const fw = await page.evaluate(() => document.documentElement.scrollWidth), fb = await page.locator('#vp-found td.vp-actions button >> nth=1').boundingBox();
	console.log('found slots: page width', fw, '| second button inside the screen:', !!fb && fb.x >= 0 && fb.x + fb.width <= 390, '| button height', fb && Math.round(fb.height));
	await page.evaluate(() => document.getElementById('vp-found-card').scrollIntoView()); await page.screenshot({ path: H.OUT + '/13-phone-found.png' });
	// Practitioners: own colours and durations open
	await page.click('text=Practitioners'); await page.click('button:has-text("Own colours and durations") >> nth=0'); await page.waitForSelector('.vp-owndur input');
	const pw = await page.evaluate(() => document.documentElement.scrollWidth), di = await page.locator('.vp-owndur input >> nth=0').boundingBox();
	console.log('own durations: page width', pw, '| duration field inside the screen:', !!di && di.x >= 0 && di.x + di.width <= 390);
	await page.evaluate(() => document.querySelector('.vp-owncolors').scrollIntoView()); await page.screenshot({ path: H.OUT + '/14-phone-durations.png' });
	await page.setViewportSize({ width: 1280, height: 900 }); await page.evaluate(() => document.querySelector('.vp-owncolors').scrollIntoView()); await page.screenshot({ path: H.OUT + '/15-desktop-durations.png' });
	await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
