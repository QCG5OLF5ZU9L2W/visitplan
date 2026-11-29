// SPDX-License-Identifier: AGPL-3.0-or-later
const H = require('./server.js');
(async () => {
	const { browser, page } = await H.launch(); const shot = (n) => page.screenshot({ path: H.OUT + '/' + n + '.png' });
	await page.click('text=Calendar week'); await page.fill('#vp-week-date', '2027-01-04'); await page.dispatchEvent('#vp-week-date', 'change'); await page.waitForSelector('button.vp-slot');
	console.log('slots shown:', await page.locator('button.vp-slot').count());
	// move: drag the last GYN slot of Monday down by 30 minutes
	const last = page.locator('[data-date="2027-01-04"] button.vp-slot').last(); let bb = await last.boundingBox();
	await page.mouse.move(bb.x + 40, bb.y + bb.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + 40, bb.y + bb.height / 2 + 20, { steps: 4 }); await page.mouse.move(bb.x + 40, bb.y + bb.height / 2 + 42, { steps: 4 }); await page.mouse.up();
	await page.waitForTimeout(300); console.log('after move, pending bar:', await page.locator('#vp-pending').count() ? await page.locator('#vp-pending').innerText() : 'NONE', '| dialog open:', await page.locator('.vp-modal').count(), '| note:', await page.locator('#vp-note').innerText());
	await shot('1-move');
	// paint: change type to AKUT across the first three GYN slots of Wednesday
	await page.click('button:has-text("Change type")'); await page.click('button.vp-typepick:has-text("AKUT")');
	const w = page.locator('[data-date="2027-01-06"] button.vp-slot'); const b0 = await w.nth(0).boundingBox(), b2 = await w.nth(2).boundingBox();
	await page.mouse.move(b0.x + 40, b0.y + 4); await page.mouse.down(); await page.mouse.move(b0.x + 40, b0.y + 20, { steps: 4 }); await page.mouse.move(b2.x + 40, b2.y + b2.height - 4, { steps: 6 }); await page.mouse.up();
	await page.waitForTimeout(300); console.log('after paint, pending bar:', await page.locator('#vp-pending').count() ? await page.locator('#vp-pending').innerText() : 'NONE', '| note:', await page.locator('#vp-note').innerText());
	console.log('wednesday labels:', (await w.allInnerTexts()).slice(0, 5).join(' | '));
	// paint with a type of another length: SELF over the next three GYN slots
	await page.click('button.vp-typepick:has-text("SELF")'); const w2 = page.locator('[data-date="2027-01-06"] button.vp-slot'); const c3 = await w2.nth(3).boundingBox(), c7 = await w2.nth(7).boundingBox();
	await page.mouse.move(c3.x + 40, c3.y + 4); await page.mouse.down(); await page.mouse.move(c7.x + 40, c7.y + c7.height - 4, { steps: 8 }); await page.mouse.up();
	await page.waitForTimeout(300); console.log('after paint SELF, pending bar:', await page.locator('#vp-pending').count() ? await page.locator('#vp-pending').innerText() : 'NONE', '| note:', await page.locator('#vp-note').innerText());
	await shot('2-paint'); const before = H.slots().length;
	page.on('dialog', d => d.accept()); await page.click('button:has-text("Roll out changes")'); await page.waitForTimeout(800);
	console.log('rolled out, note:', await page.locator('#vp-note').innerText(), '| slots', before, '->', H.slots().length);
	console.log('wed in calendar:', H.slots().filter(o => o.date === '2027-01-06').sort((a, b) => a.startMin - b.startMin).map(o => H.C.fromMin(o.startMin) + ' ' + o.typeCode).join(', '));
	console.log('mon last:', H.slots().filter(o => o.date === '2027-01-04').sort((a, b) => a.startMin - b.startMin).slice(-2).map(o => H.C.fromMin(o.startMin) + ' ' + o.typeCode).join(', '));
	await shot('3-rolled'); await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
