// SPDX-License-Identifier: AGPL-3.0-or-later
// Weekly pattern, tool "Change type": drag across the blocks of a day, they get the chosen type and keep their times.
const H = require('./server.js');
(async () => {
	const { browser, page } = await H.launch(); const shot = (n) => page.screenshot({ path: H.OUT + '/' + n + '.png' });
	const blocks = () => page.evaluate(() => { const S = window.VisitPlan.ui.state(), p = S.cfg.patterns.find(x => x.id === S.plan.patternId); return p.blocks.filter(b => +b.weekday === 1).map(b => b.start + '-' + b.end + ' ' + S.cfg.types.find(t => t.id === b.typeId).code).join(' | '); });
	await page.waitForSelector('.vp-block-move'); console.log('rest shown on blocks:', await page.locator('.vp-block-rest').allInnerTexts()); console.log('monday before:', await blocks());
	await page.click('button:has-text("Change type")'); await page.click('button.vp-typepick:has-text("AKUT")');
	const mon = page.locator('.vp-daycol[data-day="1"] .vp-block-move'), n = await mon.count(), b0 = await mon.nth(0).boundingBox(), b1 = await mon.nth(n - 1).boundingBox();
	await page.mouse.move(b0.x + 30, b0.y + 6); await page.mouse.down(); await page.mouse.move(b0.x + 30, b0.y + 30, { steps: 4 }); await page.mouse.move(b1.x + 30, b1.y + b1.height - 6, { steps: 8 }); await shot('20-pattern-painting'); await page.mouse.up();
	await page.waitForTimeout(200); console.log('monday after drag:', await blocks(), '| note:', await page.locator('#vp-note').innerText());
	await shot('21-pattern-painted');
	// one click on a block of Tuesday changes only that block; nothing moves
	const tue = page.locator('.vp-daycol[data-day="2"] .vp-block-move'); if (await tue.count()) { const t0 = await tue.nth(0).boundingBox(); await page.mouse.click(t0.x + 30, t0.y + 8); await page.waitForTimeout(200); console.log('after a click on tuesday, note:', await page.locator('#vp-note').innerText()); }
	await browser.close();
})().catch(e => { console.error('HARNESS FAILED:', e.message); process.exit(1); });
