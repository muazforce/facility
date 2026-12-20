// Takes every screenshot used in the user manual. usage: node shoot.cjs <projectRoot> <outDir> [onlyScene]
const path = require('path');
const fs = require('fs');
const [root, out, only] = process.argv.slice(2);
const { chromium } = require(path.join(root, 'node_modules', 'playwright'));
const fake = fs.readFileSync(path.join(__dirname, 'fake-supabase.js'), 'utf8');
const BASE = 'http://localhost:8765/';

async function newPage(browser, role) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.25 });
    await page.addInitScript(r => { window.__MOCK_ROLE = r; }, role);
    await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'application/javascript', body: fake }));
    page.on('pageerror', e => console.log('  PAGEERROR', e.message));
    return page;
}
const go = async (page, hash) => {
    await page.goto(BASE + 'index.html#' + hash, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2200);
};
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 82, ...opts });
const el = (page, locator, name) => locator.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 82 });
const mainRow = page => page.locator('tr').filter({ hasText: 'REVIEW BY BANK' }).filter({ hasText: 'Syarikat Maju' }).first();
const firstRowBtn = (page, title) => title === 'View' ? mainRow(page).getByRole('button', { name: 'View', exact: true }) : mainRow(page).locator(`button[title="${title}"]`);

const scenes = {
    async login(b) {
        const p = await newPage(b, 'none');
        await p.goto(BASE + 'pages/login.html', { waitUntil: 'domcontentloaded' });
        await p.waitForTimeout(1500);
        await shot(p, '01-login');
    },
    async dashboard(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'dashboard');
        await shot(p, '02-dashboard');
        await p.mouse.wheel(0, 650); await p.waitForTimeout(800);
        await shot(p, '03-dashboard-charts');
    },
    async applications(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'applications');
        await shot(p, '04-applications');
        await mainRow(p).getByRole('button', { name: 'View', exact: true }).scrollIntoViewIfNeeded();
        await p.waitForTimeout(300);
        await shot(p, '04b-applications-actions');
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.evaluate(() => document.querySelectorAll('*').forEach(e => { if (e.scrollLeft) e.scrollLeft = 0; }));
        await p.locator('#filter-status').selectOption('IN FORCE'); await p.waitForTimeout(800);
        await shot(p, '05-applications-filter', { clip: { x: 0, y: 0, width: 1600, height: 420 } });
        await p.locator('#filter-status').selectOption(''); await p.waitForTimeout(800);
        await p.getByRole('button', { name: /Add Application/ }).click(); await p.waitForTimeout(800);
        const modal = p.locator('.modal-overlay.open .modal').first();
        await el(p, modal, '06-app-form-top');
        await p.getByRole('button', { name: 'Add Officer' }).scrollIntoViewIfNeeded();
        await p.getByRole('button', { name: 'Add Officer' }).click(); await p.waitForTimeout(300);
        await p.getByRole('button', { name: 'Save Application' }).scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        await shot(p, '08-app-form-officer');
        await p.getByLabel('Last Follow-up Date', { exact: true }).evaluate(e => e.closest('.form-group, div').scrollIntoView({ block: 'start' }));
        await p.waitForTimeout(300);
        await shot(p, '07-app-form-dates');
    },
    async view(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'applications');
        await firstRowBtn(p, 'View').click(); await p.waitForTimeout(800);
        await shot(p, '09-view-top');
        await p.locator('.date-track-grid').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        await shot(p, '10-view-followup');
        await p.getByRole('button', { name: 'View History', exact: true }).click(); await p.waitForTimeout(800);
        await shot(p, '11-history-popup');
        await p.locator('.date-history-tab[data-field="date_followup"]').click(); await p.waitForTimeout(300);
        await p.getByRole('button', { name: 'Edit record' }).first().click(); await p.waitForTimeout(300);
        await shot(p, '12-history-edit');
        await p.locator('[data-cancel]').click();
        await p.getByRole('button', { name: 'Delete record' }).first().click(); await p.waitForTimeout(300);
        await shot(p, '13-history-delete');
    },
    async edit(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'applications');
        await firstRowBtn(p, 'Edit').click(); await p.waitForTimeout(800);
        await shot(p, '14-app-edit');
        const p2 = await newPage(b, 'super_admin');
        await go(p2, 'applications');
        await firstRowBtn(p2, 'Delete').click(); await p2.waitForTimeout(600);
        await shot(p2, '15-app-delete');
    },
    async attachments(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'attachments');
        await shot(p, '16-attachments');
    },
    async companies(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'companies');
        await shot(p, '17-companies');
        await p.getByRole('button', { name: /Add Company/ }).first().click(); await p.waitForTimeout(600);
        await shot(p, '18-company-add');
    },
    async banks(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'banks');
        await shot(p, '19-banks');
        await p.mouse.wheel(0, 650); await p.waitForTimeout(800);

    },
    async reports(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'reports');
        await shot(p, '21-reports');
    },
    async hod(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'bos_review');
        await shot(p, '22-hod-review');
        await p.locator('[data-review-view]').nth(1).click(); await p.waitForTimeout(700);
        await shot(p, '23-hod-review-detail');
    },
    async reviewHistory(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'review_history');
        await shot(p, '24-review-history');
    },
    async audit(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'audit_trail');
        await shot(p, '25-audit-trail');
        await p.locator('[aria-label="View changes and handling details"], [title="View changes and handling details"]').nth(1).click(); await p.waitForTimeout(600);
        await shot(p, '26-audit-detail');
    },
    async collateral(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'collateral');
        await shot(p, '27-collateral');
    },
    async users(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'users');
        await shot(p, '28-users');
        await shot(p, '28b-users-list', { clip: { x: 300, y: 440, width: 1300, height: 330 } });
    },
    async settings(b) {
        const p = await newPage(b, 'super_admin');
        await go(p, 'settings');
        await shot(p, '29-settings');
        await p.mouse.wheel(0, 650); await p.waitForTimeout(800);
        await shot(p, '30-settings-permissions');
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.locator('#admin-perm-role').scrollIntoViewIfNeeded();
        await p.selectOption('#admin-perm-role', 'hod'); await p.waitForTimeout(600);
        await p.locator('#admin-perm-role').evaluate(e => { e.closest('.card').scrollIntoView({ block: 'start' }); window.scrollBy(0, -100); document.querySelectorAll('*').forEach(x => { if (x.scrollTop && x !== document.scrollingElement) x.scrollTop -= 100; }); });
        await p.waitForTimeout(300);
        await shot(p, '30b-settings-hod');
    },
    async checker(b) {
        const p = await newPage(b, 'checker');
        await go(p, 'bos_review');
        await shot(p, '35-checker-hod-review');
    },
    async staff(b) {
        const p = await newPage(b, 'staff');
        await go(p, 'dashboard');
        await shot(p, '31-staff-dashboard');
        await go(p, 'settings');
        await shot(p, '32-staff-locked');
        await go(p, 'applications');
        await firstRowBtn(p, 'Edit').click(); await p.waitForTimeout(800);
        await p.getByRole('button', { name: 'Update Application', exact: true }).scrollIntoViewIfNeeded();
        await shot(p, '33-staff-edit');
        await p.getByRole('button', { name: 'Update Application', exact: true }).click(); await p.waitForTimeout(500);
        await shot(p, '33b-staff-submitted', { clip: { x: 1000, y: 0, width: 600, height: 900 } });
        await p.waitForTimeout(4500);
        await go(p, 'my_requests');
        await shot(p, '36-my-requests');
    }
};

(async () => {
    fs.mkdirSync(out, { recursive: true });
    const browser = await chromium.launch();
    for (const [name, fn] of Object.entries(scenes)) {
        if (only && only !== name) continue;
        try { await fn(browser); console.log('ok', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
    }
    await browser.close();
})();
