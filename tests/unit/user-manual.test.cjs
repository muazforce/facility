const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');
const { publicDir, addScripts, addStyles } = require('./helpers/app-files.cjs');

test('every role can open the user manual from the menu', async () => {
    const browser = await chromium.launch();
    try {
        for (const role of ['super_admin', 'hod', 'staff']) {
            const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
            await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<div id="app"></div>' }));
            await page.goto('http://app.test/#reports');
            await addStyles(page);
            await page.evaluate(value => {
                window.testRole = value;
                window.eval(`var Auth = { isSuperAdmin: () => testRole === 'super_admin', isReviewer: () => testRole !== 'staff',
                    getEmail: () => 'user@example.com', getRoleLabel: () => testRole, logout() {} };`);
            }, role);
            await addScripts(page, 'ui');
            await addScripts(page, 'app');
            await page.evaluate(() => { window.eval('App.renderShell(); UI.initSidebar();'); });

            const link = page.getByRole('link', { name: 'User Manual' });
            const href = await link.getAttribute('href');
            assert.equal(fs.readFileSync(path.join(publicDir, href)).subarray(0, 5).toString(), '%PDF-');

            const [manual] = await Promise.all([page.waitForEvent('popup'), link.click()]);
            await manual.close();
            assert.equal(new URL(page.url()).hash, '#reports', 'the current page stays open');

            if (process.env.SHOT && role === 'staff') await page.screenshot({ path: process.env.SHOT });
            await page.close();
        }
    } finally {
        await browser.close();
    }
});
