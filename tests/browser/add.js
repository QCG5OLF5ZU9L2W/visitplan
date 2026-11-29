// SPDX-License-Identifier: AGPL-3.0-or-later
const H = require('./server.js');
(async () => {
	const { browser, page } = await H.launch(); page.on('dialog', d => d.accept());
	console.log('plan filled from calendar:', (await page.locator('#vp-note').innerText()).slice(0, 60), '| blocks:', H.cfg().patterns[0].blocks.length);
	await page.screenshot({ path: H.OUT + '/8-pattern.png' });
	await page.click('text=Calendar week'); await page.fill('#vp-week-date', '2027-01-04'); await page.dispatchEvent('#vp-week-date', 'change'); await page.waitForSelector('button.vp-slot');
	await page.click('button.vp-typepick:has-text("AKUT")');
	const col = await page.locator('[data-date="2027-01-05"][data-pract="p1"]').boundingBox(); const y = (min) => col.y + (min - 420) * 1.4; const before = H.slots().length;
	await page.mouse.move(col.x + 60, y(600)); await page.mouse.down(); await page.mouse.move(col.x + 60, y(660), { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(300);
	console.log('drag on empty day: calendar', before, '->', H.slots().length, '| noted new slots:', await page.locator('[data-new]').count());
	// drop the SELF chip on an empty spot of Thursday
	const chip = await page.locator('button.vp-typepick:has-text("SELF")').boundingBox(); const thu = await page.locator('[data-date="2027-01-07"][data-pract="p1"]').boundingBox();
	await page.mouse.move(chip.x + 20, chip.y + 10); await page.mouse.down(); await page.mouse.move(thu.x + 170, thu.y - 30, { steps: 10 }); await page.mouse.move(thu.x + 60, thu.y + (540 - 420) * 1.4, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(300);
	console.log('chip dropped on empty spot: noted new slots:', await page.locator('[data-new]').count(), '| note:', await page.locator('#vp-note').innerText());
	await page.screenshot({ path: H.OUT + '/9-week.png' });
	await page.click('button:has-text("Roll out changes")'); await page.waitForTimeout(800);
	console.log('rolled out: calendar', before, '->', H.slots().length, '|', H.slots().filter(o => o.date === '2027-01-07').map(o => H.C.fromMin(o.startMin) + ' ' + o.typeCode).join(', '));
	await page.click('text=Settings'); await page.waitForTimeout(200); await page.screenshot({ path: H.OUT + '/10-settings.png' });
	await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
