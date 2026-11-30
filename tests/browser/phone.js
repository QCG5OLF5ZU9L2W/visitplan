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
	await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
