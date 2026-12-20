const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const ids = {
    admin: 'aaaaaaaa-0000-4000-8000-000000000001',
    hod: 'aaaaaaaa-0000-4000-8000-000000000002',
    staff: 'aaaaaaaa-0000-4000-8000-000000000004',
    staff2: 'aaaaaaaa-0000-4000-8000-000000000005'
};

test('change requests are readable by their owner or a reviewer, and not decided by the requester', async () => {
    const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
    const db = new PGlite();
    try {
        await db.exec(`CREATE ROLE authenticated; CREATE SCHEMA auth;
            CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
            CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{"email":"user@example.com"}'::jsonb $$;
            CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'authenticated'::text $$;
            CREATE TABLE profiles (id uuid PRIMARY KEY, email text,
                role text NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'staff')), updated_at timestamptz);
            CREATE TABLE page_permissions (id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                role text NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'staff')),
                page_key text NOT NULL, is_allowed boolean DEFAULT true, UNIQUE (role, page_key));
            INSERT INTO profiles(id, email, role) VALUES ('${ids.admin}', 'admin@x', 'super_admin'),
                ('${ids.hod}', 'hod@x', 'staff'), ('${ids.staff}', 'staff@x', 'staff'), ('${ids.staff2}', 'staff2@x', 'staff');
            INSERT INTO page_permissions(role, page_key, is_allowed) VALUES ('staff', 'applications', true);`);
        await db.exec(read('setup_database.sql').match(/CREATE TABLE IF NOT EXISTS applications \([\s\S]*?\n\);/)[0]);
        await db.exec(read('add_change_requests_table.sql'));
        await db.exec(`GRANT USAGE ON SCHEMA public, auth TO authenticated;
            GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;`);
        await db.exec(read('add_application_edit_review.sql'));
        await db.exec(`CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
            SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin') $$;`);
        await db.exec(read('add_hod_role.sql'));
        await db.exec(`UPDATE profiles SET role = 'hod' WHERE id = '${ids.hod}'`);
        await db.exec(read('restrict_change_requests.sql'));
        await db.exec(read('restrict_change_requests.sql')); // rerunnable

        const login = async id => {
            await db.exec('RESET ROLE');
            await db.query("SELECT set_config('test.uid', $1, false)", [id]);
            await db.exec('SET ROLE authenticated');
        };
        const submit = async (id, entity, action, name) => {
            await login(id);
            return (await db.query(`INSERT INTO change_requests(entity, action, payload, summary, status, requested_by)
                VALUES ($1, $2, $3::jsonb, $4, 'PENDING', $5) RETURNING id`,
                [entity, action, JSON.stringify({ name }), name, id])).rows[0].id;
        };
        const visible = async id => { await login(id); return (await db.query('SELECT summary FROM change_requests ORDER BY summary')).rows.map(r => r.summary); };
        const decide = async (id, requestId) => {
            await login(id);
            return (await db.query(`UPDATE change_requests SET status = 'APPROVED' WHERE id = $1 RETURNING id`, [requestId])).rows.length;
        };

        const bankReq = await submit(ids.staff, 'bank', 'CREATE', 'staff bank');
        await submit(ids.staff2, 'company', 'DELETE', 'staff2 company');
        const hodReq = await submit(ids.hod, 'collateral', 'CREATE', 'hod collateral');

        assert.deepEqual(await visible(ids.staff), ['staff bank'], 'staff only sees their own request');
        assert.deepEqual(await visible(ids.staff2), ['staff2 company']);
        assert.deepEqual(await visible(ids.hod), ['hod collateral', 'staff bank', 'staff2 company'], 'HOD sees every request');
        assert.equal((await visible(ids.admin)).length, 3);

        assert.equal(await decide(ids.staff2, bankReq), 0, 'plain staff cannot decide another request');
        assert.equal(await decide(ids.hod, hodReq), 0, 'HOD cannot approve their own request');
        assert.equal(await decide(ids.hod, bankReq), 1, 'HOD can approve staff request');
        assert.equal(await decide(ids.admin, hodReq), 1);
    } finally {
        await db.close();
    }
});

async function loadApp(page) {
    await page.setContent('<div id="app"></div>');
    await page.addScriptTag({ path: path.join(root, 'js/ui.js') });
    await page.addScriptTag({ path: path.join(root, 'js/auth.js') });
    await page.addScriptTag({ content: `const supabaseClient = {}; const SUPABASE_URL = ''; const SUPABASE_ANON = '';` });
    await page.addScriptTag({ path: path.join(root, 'js/data.js') });
    await page.addScriptTag({ path: path.join(root, 'js/app.js') });
}

test('HOD Review lists company, bank, collateral and delete requests and can approve them', async () => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await loadApp(page);
        const result = await page.evaluate(async () => {
            Auth.session = { user: { id: 'u-hod' } };
            Auth.profile = { role: 'hod', can_review: false, email: 'hod@x' };
            const requests = [
                { id: 'r1', entity: 'bank', action: 'DELETE', record_id: 'b1', payload: {}, before_payload: { name: 'Bank Lama' }, summary: 'Delete bank: Bank Lama', status: 'PENDING', requested_by: 'u-staff', requested_by_email: 'staff@x', created_at: '2026-12-01' },
                { id: 'r2', entity: 'company', action: 'CREATE', record_id: null, payload: { name: 'Syarikat Baru' }, summary: 'New company: Syarikat Baru', status: 'PENDING', requested_by: 'u-staff', created_at: '2026-12-02' },
                { id: 'r3', entity: 'collateral', action: 'UPDATE', record_id: 'c1', payload: { name: 'FD', description: 'baru' }, before_payload: { name: 'FD', description: 'lama' }, summary: 'Edit collateral', status: 'PENDING', requested_by: 'u-staff', created_at: '2026-12-03' },
                { id: 'r4', entity: 'application', action: 'DELETE', record_id: 'a1', payload: {}, summary: 'Delete application', status: 'PENDING', requested_by: 'u-staff', created_at: '2026-12-04' },
                { id: 'r5', entity: 'company', action: 'UPDATE', record_id: 'x', payload: { name: 'n' }, summary: 'Unsupported', status: 'PENDING', requested_by: 'u-staff', created_at: '2026-12-05' },
                { id: 'r6', entity: 'bank', action: 'CREATE', payload: { name: 'Own bank' }, summary: 'Own request', status: 'PENDING', requested_by: 'u-hod', created_at: '2026-12-06' }
            ];
            DB.fetchChangeRequests = async () => requests;
            const applied = [];
            supabaseClient.from = () => ({ select: () => ({ eq: (_, id) => ({ single: async () => ({ data: requests.find(r => r.id === id), error: null }) }) }) });
            DB._fetchRecord = async () => ({ name: 'Bank Lama' });
            DB._applyChange = async (entity, action, recordId) => { applied.push([entity, action, recordId]); return null; };
            DB.updateChangeRequest = async (id, updates) => { Object.assign(requests.find(r => r.id === id), updates); return {}; };
            const el = document.getElementById('app');
            await App.renderBosReview(el);
            const titles = [...el.querySelectorAll('.bos-card-title')].map(e => e.textContent.trim());
            const approveButtons = el.querySelectorAll('button.btn-primary').length;
            const collateralDialog = document.getElementById('review-details-r3').textContent;
            const deleteDialog = document.getElementById('review-details-r1').textContent;
            await App.approveChangeRequest('r1');
            await new Promise(r => setTimeout(r, 0));
            const after = [...el.querySelectorAll('.bos-card-title')].map(e => e.textContent.trim());
            return { titles, approveButtons, collateralDialog, deleteDialog, applied, after };
        });
        assert.deepEqual(result.titles, ['Delete bank: Bank Lama', 'New company: Syarikat Baru', 'Edit collateral', 'Delete application', 'Own request']);
        assert.equal(result.approveButtons, 4, 'no Approve button on the reviewer\'s own request');
        assert.match(result.collateralDialog, /Original:\s*lama/);
        assert.match(result.collateralDialog, /Proposed:\s*baru/);
        assert.match(result.deleteDialog, /bank record will be permanently deleted/);
        assert.deepEqual(result.applied, [['bank', 'DELETE', 'b1']]);
        assert.ok(!result.after.includes('Delete bank: Bank Lama'), 'approved request leaves the list');
    } finally { await browser.close(); }
});

test('staff can follow their own requests in My Requests', async () => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await loadApp(page);
        const result = await page.evaluate(async () => {
            DB.fetchPagePermissions = async role => [{ role, page_key: 'dashboard', is_allowed: true }];
            const menuFor = async (role, can_review = false) => {
                Auth.session = { user: { id: 'u-' + role } };
                Auth.profile = { role, can_review, email: role + '@x' };
                App._pagePermissions = null;
                App.renderShell();
                return {
                    menu: [...document.querySelectorAll('#sidebar-nav .sidebar-nav-item')].some(e => e.dataset.page === 'my_requests'),
                    allowed: await App.isPageAllowed('my_requests')
                };
            };
            const access = { staff: await menuFor('staff'), hod: await menuFor('hod'), admin: await menuFor('super_admin') };

            Auth.session = { user: { id: 'u-staff' } };
            Auth.profile = { role: 'staff', email: 'staff@x' };
            let queried;
            supabaseClient.from = () => ({ select: () => ({ eq: (col, val) => { queried = [col, val]; return { order: async () => ({ error: null, data: [
                { id: '1', entity: 'bank', action: 'CREATE', payload: { name: 'Bank A' }, summary: 'New bank: Bank A', status: 'PENDING', created_at: '2026-12-01' },
                { id: '2', entity: 'application', action: 'UPDATE', record_id: 'a', payload: {}, summary: 'Edit application', status: 'REJECTED', reviewed_by_email: 'hod@x', reviewed_at: '2026-12-02', review_notes: 'Dokumen tak lengkap', created_at: '2026-12-01' },
                { id: '3', entity: 'collateral', action: 'DELETE', record_id: 'c', payload: {}, summary: 'Delete collateral: FD', status: 'APPROVED', reviewed_by_email: 'hod@x', reviewed_at: '2026-12-03', created_at: '2026-12-01' }
            ] }) }; } }) });
            const el = document.getElementById('app');
            await App.renderMyRequests(el);
            const pills = [...el.querySelectorAll('.pill-stat-val')].map(e => e.textContent);
            const text = el.textContent;
            const select = el.querySelector('#my-requests-filter');
            select.value = 'REJECTED';
            select.dispatchEvent(new Event('change'));
            const rejectedOnly = [...el.querySelectorAll('.bos-card-title')].map(e => e.textContent);
            return { access, queried, pills, text, rejectedOnly };
        });
        assert.deepEqual(result.access.staff, { menu: true, allowed: true });
        assert.deepEqual(result.access.hod, { menu: true, allowed: true });
        assert.equal(result.access.admin.menu, false, 'super admin changes apply directly, so no My Requests menu');
        assert.deepEqual(result.queried, ['requested_by', 'u-staff'], 'only the user\'s own requests are fetched');
        assert.deepEqual(result.pills, ['1', '1', '1']);
        assert.match(result.text, /Waiting for review/);
        assert.match(result.text, /Rejected by hod@x/);
        assert.match(result.text, /Dokumen tak lengkap/);
        assert.deepEqual(result.rejectedOnly, ['Edit application']);
    } finally { await browser.close(); }
});

test('staff submissions keep the original record and Settings shows the HOD label', async () => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await loadApp(page);
        const result = await page.evaluate(async () => {
            Auth.session = { user: { id: 'u-staff' } };
            Auth.profile = { role: 'staff', email: 'staff@x' };
            let inserted;
            DB._fetchRecord = async (entity, id) => ({ id, name: 'Bank Lama', bfr_current: 6.5 });
            DB.insertChangeRequest = async cr => { inserted = cr; return cr; };
            const res = await DB.saveChange('bank', 'UPDATE', 'b1', { name: 'Bank Baru' }, 'Edit bank');
            Auth.profile = { role: 'hod', email: 'hod@x' };
            DB.fetchPagePermissions = async () => [];
            const el = document.getElementById('app');
            try { await App.renderSettings(el); } catch (_) { /* later loaders need Supabase */ }
            return { queued: res.queued, before: inserted.before_payload, label: document.getElementById('settings-role-label')?.textContent };
        });
        assert.equal(result.queued, true);
        assert.deepEqual(result.before, { id: 'b1', name: 'Bank Lama', bfr_current: 6.5 });
        assert.equal(result.label, 'HOD');
    } finally { await browser.close(); }
});
