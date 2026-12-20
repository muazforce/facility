const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const ids = {
    admin: 'aaaaaaaa-0000-4000-8000-000000000001',
    hod: 'aaaaaaaa-0000-4000-8000-000000000002',
    checker: 'aaaaaaaa-0000-4000-8000-000000000003',
    staff: 'aaaaaaaa-0000-4000-8000-000000000004',
    staff2: 'aaaaaaaa-0000-4000-8000-000000000005',
    app: 'bbbbbbbb-0000-4000-8000-000000000001'
};

test('HOD role and HOD tick control who can approve staff changes', async () => {
    const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
    const db = new PGlite();
    try {
        await db.exec(`CREATE ROLE authenticated; CREATE SCHEMA auth;
            CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
            CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{"email":"user@example.com"}'::jsonb $$;
            CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'authenticated'::text $$;
            CREATE TABLE profiles (id uuid PRIMARY KEY, email text,
                role text NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'staff')),
                updated_at timestamptz);
            CREATE TABLE page_permissions (id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
                role text NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'staff')),
                page_key text NOT NULL, is_allowed boolean DEFAULT true, UNIQUE (role, page_key));
            INSERT INTO profiles(id, email, role) VALUES
                ('${ids.admin}', 'admin@x', 'super_admin'), ('${ids.hod}', 'hod@x', 'staff'),
                ('${ids.checker}', 'checker@x', 'staff'), ('${ids.staff}', 'staff@x', 'staff'),
                ('${ids.staff2}', 'staff2@x', 'staff');
            INSERT INTO page_permissions(role, page_key, is_allowed) VALUES
                ('staff', 'applications', true), ('staff', 'dashboard', true),
                ('staff', 'bos_review', true), ('staff', 'review_history', false), ('staff', 'settings', false);`);
        await db.exec(read('setup_database.sql').match(/CREATE TABLE IF NOT EXISTS applications \([\s\S]*?\n\);/)[0]);
        await db.exec(read('add_change_requests_table.sql'));
        await db.exec(`ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
            CREATE POLICY app_access ON applications FOR ALL USING (true);
            GRANT USAGE ON SCHEMA public, auth TO authenticated;
            GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
            INSERT INTO applications(id, category, company, status) VALUES ('${ids.app}', 'COMPANY', 'Company', 'IN PROGRESS');`);
        await db.exec(read('add_application_edit_review.sql'));
        await db.exec(`CREATE OR REPLACE FUNCTION public.is_super_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
                SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin') $$;
            ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
            CREATE POLICY "read" ON profiles FOR SELECT USING (true);
            CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
            CREATE POLICY "Super admin can update any profile" ON profiles FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());`);

        // Before the migration every staff account with the HOD Review page could approve.
        const login = async id => {
            await db.exec('RESET ROLE');
            await db.query("SELECT set_config('test.uid', $1, false)", [id]);
            await db.exec('SET ROLE authenticated');
        };
        const canReview = async id => { await login(id); return (await db.query('SELECT can_review_application_edits() AS ok')).rows[0].ok; };
        assert.equal(await canReview(ids.staff), true, 'old behaviour: page toggle granted approval');

        await db.exec('RESET ROLE');
        const migration = read('add_hod_role.sql');
        await db.exec(migration);
        await db.exec(migration); // rerunnable
        await db.exec(`UPDATE profiles SET role = 'hod' WHERE id = '${ids.hod}';
            UPDATE profiles SET can_review = true WHERE id = '${ids.checker}';`);

        assert.equal(await canReview(ids.admin), true);
        assert.equal(await canReview(ids.hod), true);
        assert.equal(await canReview(ids.checker), true, 'staff with the HOD tick can approve');
        assert.equal(await canReview(ids.staff), false, 'plain staff cannot approve even with the page open');

        await db.exec('RESET ROLE');
        const hodPerms = Object.fromEntries((await db.query("SELECT page_key, is_allowed FROM page_permissions WHERE role = 'hod'")).rows.map(r => [r.page_key, r.is_allowed]));
        assert.deepEqual(hodPerms, { applications: true, dashboard: true, bos_review: true, review_history: true, settings: false });
        assert.equal((await db.query("SELECT count(*)::int AS n FROM page_permissions WHERE role = 'hod'")).rows[0].n, 5, 'rerun must not duplicate HOD rows');
        await assert.rejects(db.exec(`UPDATE profiles SET role = 'manager' WHERE id = '${ids.staff}'`), /check constraint/);

        // Staff cannot give themselves the tick or a new role.
        await login(ids.staff);
        await db.exec(`UPDATE profiles SET can_review = true, role = 'hod' WHERE id = '${ids.staff}'`);
        await db.exec('RESET ROLE');
        const self = (await db.query(`SELECT role, can_review FROM profiles WHERE id = '${ids.staff}'`)).rows[0];
        assert.deepEqual(self, { role: 'staff', can_review: false });
        await login(ids.staff);
        await assert.rejects(db.exec(`INSERT INTO profiles(id, email, role, can_review) VALUES ('${ids.staff}'::uuid, 'x', 'staff', true)`), /row-level security|duplicate/);

        // Approval through the review RPC.
        const submit = async (status) => (await db.query(`SELECT to_jsonb(submit_application_edit($1, $2::jsonb,
            (SELECT to_jsonb(a) FROM applications a WHERE id = $1), 'Edit')) AS r`, [ids.app, JSON.stringify({ status })])).rows[0].r;
        const review = (id, decision) => db.query('SELECT review_application_edit($1, $2)', [id, decision]);
        const statusNow = async () => { await db.exec('RESET ROLE'); return (await db.query(`SELECT status FROM applications WHERE id = '${ids.app}'`)).rows[0].status; };

        await login(ids.staff);
        const first = await submit('REVIEW BY BANK');
        assert.equal(first.status, 'PENDING');
        await login(ids.staff2);
        await assert.rejects(review(first.id, 'APPROVED'), /HOD Review access is required/);
        await login(ids.checker);
        await review(first.id, 'APPROVED');
        assert.equal(await statusNow(), 'REVIEW BY BANK');

        await login(ids.checker);
        const own = await submit('ON HOLD');
        await assert.rejects(review(own.id, 'APPROVED'), /Another reviewer must review your changes/);
        await login(ids.hod);
        await review(own.id, 'APPROVED');
        assert.equal(await statusNow(), 'ON HOLD');

        await login(ids.hod);
        const byHod = await submit('IN PROGRESS');
        assert.equal(byHod.status, 'PENDING', 'HOD edits still need another reviewer');
        await assert.rejects(review(byHod.id, 'RESTORE'), /Only HOD can restore/, 'restore stays super admin only');

        // Removing the tick removes the right.
        await login(ids.admin);
        await db.exec(`UPDATE profiles SET can_review = false WHERE id = '${ids.checker}'`);
        assert.equal(await canReview(ids.checker), false);
        await login(ids.checker);
        await assert.rejects(review(byHod.id, 'APPROVED'), /HOD Review access is required/);
    } finally {
        await db.close();
    }
});

test('Auth.isReviewer and role labels follow the same rule as the database', () => {
    const ctx = { supabaseClient: {}, window: {}, console };
    vm.createContext(ctx);
    vm.runInContext(read('js/auth.js') + '\n;this.Auth = Auth;', ctx);
    const Auth = ctx.Auth;
    const as = (role, can_review = false) => { Auth.session = { user: { id: 'u' } }; Auth.profile = { role, can_review }; return Auth; };
    assert.equal(as('super_admin').isReviewer(), true);
    assert.equal(as('hod').isReviewer(), true);
    assert.equal(as('staff', true).isReviewer(), true);
    assert.equal(as('staff').isReviewer(), false);
    assert.equal(as('hod').getRoleLabel(), 'HOD');
    assert.equal(as('staff', true).getRoleLabel(), 'Staff (HOD)');
    assert.equal(as('staff').getRoleLabel(), 'Staff');
    Auth.session = null;
    assert.equal(Auth.isReviewer(), false);
});

test('HOD Review page and menu are only for accounts that can approve', async () => {
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.setContent('<div id="app"></div><div id="perm-host"><div id="admin-page-permissions"></div></div>');
        await page.addScriptTag({ path: path.join(root, 'js/ui.js') });
        await page.addScriptTag({ path: path.join(root, 'js/auth.js') });
        await page.addScriptTag({ content: `const supabaseClient = {}; const SUPABASE_URL = ''; const SUPABASE_ANON = '';` });
        await page.addScriptTag({ path: path.join(root, 'js/data.js') });
        await page.addScriptTag({ path: path.join(root, 'js/app.js') });
        const result = await page.evaluate(async () => {
            // Staff page settings still say HOD Review is allowed; that must not matter any more.
            DB.fetchPagePermissions = async role => ['dashboard', 'applications', 'bos_review', 'settings']
                .map((page_key, i) => ({ id: role + i, role, page_key, is_allowed: page_key !== 'settings' }));
            const as = async (role, can_review = false) => {
                Auth.session = { user: { id: 'u-' + role } };
                Auth.profile = { role, can_review, email: role + '@x' };
                App._pagePermissions = null;
                App.renderShell();
                const menu = [...document.querySelectorAll('#sidebar-nav .sidebar-nav-item')].map(e => e.dataset.page);
                return { menu: menu.includes('bos_review'), page: await App.isPageAllowed('bos_review'), dashboard: await App.isPageAllowed('dashboard') };
            };
            const out = {
                staff: await as('staff'),
                ticked: await as('staff', true),
                hod: await as('hod'),
                admin: await as('super_admin')
            };
            await App.loadAdminPagePermissions();
            out.settingsRows = [...document.querySelectorAll('#admin-page-permissions .admin-row-name')].map(e => e.textContent.trim());
            return out;
        });
        assert.deepEqual(result.staff, { menu: false, page: false, dashboard: true });
        assert.deepEqual(result.ticked, { menu: true, page: true, dashboard: true });
        assert.deepEqual(result.hod, { menu: true, page: true, dashboard: true });
        assert.equal(result.admin.menu, true);
        assert.equal(result.admin.page, true);
        assert.ok(!result.settingsRows.includes('HOD Review'), 'HOD Review toggle is no longer offered in Settings');
        assert.ok(result.settingsRows.includes('Applications'));
    } finally { await browser.close(); }
});
