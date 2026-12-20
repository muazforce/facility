const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const MIN = 60 * 1000;

const fakeSupabase = `
    window.__signOuts = 0;
    window.__session = { user: { id: 'u1', email: 'a@x' }, access_token: 't' };
    window.supabase = { createClient: () => ({ auth: {
        getSession: async () => ({ data: { session: window.__session } }),
        signOut: async () => { window.__signOuts++; window.__session = null; return { error: null }; },
        signInWithPassword: async () => ({ data: { session: window.__session = { user: { id: 'u1' } } }, error: null })
    }, from: () => ({ select() { return this; }, eq() { return this; }, async maybeSingle() { return { data: { id: 'u1', role: 'staff' } }; } }) }) };`;

async function setupIdle(page) {
    await page.route('http://localhost/', r => r.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' }));
    await page.goto('http://localhost/');
    await page.addScriptTag({ content: fakeSupabase });
    await page.addScriptTag({ content: `const SUPABASE_URL=''; const SUPABASE_ANON=''; const supabaseClient = window.supabase.createClient();` });
    await page.addScriptTag({ path: path.join(root, 'js/idle.js') });
    await page.evaluate(() => { window.__now = 1_000_000_000_000; IdleSession.now = () => window.__now; });
}

test('a stored session is ended only after the idle timeout', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await setupIdle(page);
        const r = await page.evaluate(async (MIN) => {
            const out = {};
            out.timeoutMinutes = IdleSession.TIMEOUT_MS / MIN;
            out.firstVisit = await IdleSession.checkStoredSession();
            out.markedOnFirstVisit = IdleSession.lastActivity() === window.__now;
            localStorage.setItem(IdleSession.STORAGE_KEY, String(window.__now - 44 * MIN));
            out.at44 = await IdleSession.checkStoredSession();
            localStorage.setItem(IdleSession.STORAGE_KEY, String(window.__now - 46 * MIN));
            out.at46 = await IdleSession.checkStoredSession();
            out.signOuts = window.__signOuts;
            out.keyCleared = IdleSession.lastActivity() === null;
            return out;
        }, MIN);
        assert.deepEqual(r, { timeoutMinutes: 45, firstVisit: true, markedOnFirstVisit: true, at44: true, at46: false, signOuts: 1, keyCleared: true });
    } finally { await browser.close(); }
});

test('open page warns two minutes before, activity keeps the session, and timeout signs out', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await setupIdle(page);
        await page.evaluate(() => { window.__timedOut = 0; IdleSession.start(() => { window.__timedOut++; }); });
        const advance = mins => page.evaluate(async ({ mins, MIN }) => { window.__now += mins * MIN; await IdleSession.check(); }, { mins, MIN });

        await advance(42);
        assert.equal(await page.locator('#idle-warning').count(), 0, 'no warning before 43 minutes');
        await advance(1.5);
        await page.getByText('You will be signed out in about 2 minutes').waitFor();
        await page.getByRole('button', { name: 'Stay signed in' }).click();
        assert.equal(await page.locator('#idle-warning').count(), 0);

        await advance(44);
        assert.equal(await page.locator('#idle-warning').count(), 1);
        await page.mouse.move(200, 200); await page.mouse.move(220, 210);
        assert.equal(await page.locator('#idle-warning').count(), 1, 'moving the mouse alone keeps the warning up');
        await page.keyboard.press('Shift'); // typing, clicking or scrolling counts and hides it
        await page.locator('#idle-warning').waitFor({ state: 'detached' });
        assert.equal(await page.evaluate(() => window.__timedOut), 0);

        await advance(30);
        await page.mouse.move(10, 10); await page.mouse.move(40, 40); // activity resets the clock
        await advance(30);
        assert.equal(await page.evaluate(() => window.__timedOut), 0, '30 + 30 minutes with activity in between stays signed in');

        await advance(46);
        assert.deepEqual(await page.evaluate(() => ({ timedOut: window.__timedOut, signOuts: window.__signOuts, key: IdleSession.lastActivity() })),
            { timedOut: 1, signOuts: 1, key: null });
        await advance(10);
        assert.equal(await page.evaluate(() => window.__timedOut), 1, 'timeout fires once');
    } finally { await browser.close(); }
});

test('activity in another tab keeps this tab signed in', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await setupIdle(page);
        await page.evaluate(() => { window.__timedOut = 0; IdleSession.start(() => { window.__timedOut++; }); });
        await page.evaluate(async MIN => {
            window.__now += 44 * MIN;
            localStorage.setItem(IdleSession.STORAGE_KEY, String(window.__now - 1 * MIN)); // other tab active a minute ago
            window.__now += 2 * MIN;
            await IdleSession.check();
        }, MIN);
        assert.equal(await page.evaluate(() => window.__timedOut), 0);
        assert.equal(await page.locator('#idle-warning').count(), 0);
    } finally { await browser.close(); }
});

test('Auth.init and the login page refuse a session left idle too long', async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await setupIdle(page);
        await page.addScriptTag({ path: path.join(root, 'js/auth.js') });
        const r = await page.evaluate(async MIN => {
            localStorage.setItem(IdleSession.STORAGE_KEY, String(Date.now() - 2 * MIN));
            IdleSession.now = () => Date.now();
            const fresh = await Auth.init();
            window.__session = { user: { id: 'u1' } };
            localStorage.setItem(IdleSession.STORAGE_KEY, String(Date.now() - 50 * MIN));
            const stale = await Auth.init();
            return { fresh: !!fresh, stale, idleExpired: Auth.idleExpired, signOuts: window.__signOuts };
        }, MIN);
        assert.deepEqual(r, { fresh: true, stale: null, idleExpired: true, signOuts: 1 });

        const login = await browser.newPage();
        await login.route('https://cdn.jsdelivr.net/**', rt => rt.fulfill({ contentType: 'text/javascript', body: fakeSupabase }));
        await login.route('https://unpkg.com/**', rt => rt.fulfill({ contentType: 'text/javascript', body: '' }));
        await login.route('https://fonts.googleapis.com/**', rt => rt.fulfill({ contentType: 'text/css', body: '' }));
        await login.route('http://app.test/**', rt => {
            const file = new URL(rt.request().url()).pathname;
            return rt.fulfill({ path: path.join(root, file) });
        });
        await login.addInitScript(MIN => { localStorage.setItem('fm_last_activity', String(Date.now() - 50 * MIN)); }, MIN);
        await login.goto('http://app.test/pages/login.html?reason=idle');
        await login.getByText('There was no activity for 45 minutes').waitFor();
        await login.waitForTimeout(300);
        assert.match(login.url(), /login\.html/, 'stale session must not jump into the app');
        assert.equal(await login.evaluate(() => window.__signOuts), 1);
    } finally { await browser.close(); }
});
