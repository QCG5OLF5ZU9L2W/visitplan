// SPDX-License-Identifier: AGPL-3.0-or-later
const H = require('./server.js');
(async () => {
	const { browser, page } = await H.launch();
	await page.click('text=Calendar week'); await page.fill('#vp-week-date', '2027-01-04'); await page.dispatchEvent('#vp-week-date', 'change'); await page.waitForSelector('button.vp-slot');
	// drag the AKUT chip onto Monday's GYN slots 2..4, in the default tool "Move and add"
	const chip = await page.locator('button.vp-typepick:has-text("AKUT")').boundingBox(); const m = page.locator('[data-date="2027-01-04"] button.vp-slot'); const s1 = await m.nth(1).boundingBox(), s3 = await m.nth(3).boundingBox();
	await page.mouse.move(chip.x + 20, chip.y + 10); await page.mouse.down(); await page.mouse.move(s1.x + 50, s1.y + 5, { steps: 12 }); await page.mouse.move(s3.x + 50, s3.y + s3.height - 5, { steps: 8 }); await page.screenshot({ path: H.OUT + '/4-chip-drag.png' }); await page.mouse.up();
	await page.waitForTimeout(300); console.log('chip drag, pending:', await page.locator('#vp-pending').count(), '| note:', await page.locator('#vp-note').innerText());
	console.log('monday labels:', (await m.allInnerTexts()).slice(0, 6).join(' | '));
	await page.waitForTimeout(500);
	await page.click('button.vp-typepick:has-text("SELF")'); console.log('selected after click:', await page.locator('button.vp-typepick-sel').allInnerTexts());
	await page.screenshot({ path: H.OUT + '/5-chip-done.png' }); await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
