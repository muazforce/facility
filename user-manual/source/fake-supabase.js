// In-memory stand-in for supabase-js used only to take user-manual screenshots.
(function () {
    const role = window.__MOCK_ROLE || 'super_admin';
    const users = {
        super_admin: { id: 'u-admin', email: 'admin@syarikat.com.my' },
        staff: { id: 'u-staff', email: 'aina@syarikat.com.my' },
        hod: { id: 'u-hod', email: 'hafizah@syarikat.com.my' },
        checker: { id: 'u-checker', email: 'faiz@syarikat.com.my' }
    };
    const me = users[role] || null;
    const uid = (() => { let n = 1000; return () => `00000000-0000-4000-8000-${String(n++).padStart(12, '0')}`; })();
    const daysAgo = d => { const t = new Date('2026-12-15T09:00:00+08:00'); t.setDate(t.getDate() - d); return t; };
    const iso = d => daysAgo(d).toISOString();
    const day = d => daysAgo(d).toISOString().slice(0, 10);

    const companies = ['Syarikat Maju Jaya Sdn Bhd', 'Teras Bina Holdings Sdn Bhd', 'Delima Logistik Sdn Bhd', 'Sinar Agro Industries Sdn Bhd', 'Puncak Hartanah Sdn Bhd', 'Nusantara Marine Services Sdn Bhd']
        .map((name, i) => ({ id: uid(), name, created_at: iso(300 - i) }));
    const banks = [['Maybank', 6.65, 6.90], ['CIMB Bank', 6.60, 6.85], ['Bank Islam', 6.62, 6.87], ['Bank Muamalat', 6.70, 6.95], ['RHB Bank', 6.55, 6.80], ['AmBank', 6.64, 6.89]]
        .map(([name, c, p]) => ({ id: uid(), name, bfr_current: c, bfr_previous: p, updated_at: iso(20) }));
    const collaterals = [['80% SJPP, 20% FD', 'Jaminan SJPP dengan tambahan simpanan tetap'], ['Hartanah (Lien)', 'Gadaian hartanah komersial'], ['Fixed Deposit 100%', 'Simpanan tetap penuh'], ['Corporate Guarantee', 'Jaminan korporat syarikat induk']]
        .map(([name, description]) => ({ id: uid(), name, description, created_at: iso(200), updated_at: iso(200) }));

    const A = (o) => Object.assign({ id: uid(), category: 'COMPANY', year_application: 2026, bfr: '', property_detail: null, collateral: collaterals[0].name, profit_rate: 'BFR + 1%', rate_tenure: '7 YEARS', fixed_deposit: '-', app_details: '', progress: 50, date_doc_sent: null, date_followup: null, date_doc_sent_note: null, date_followup_note: null, date_updated: day(5), total_requested: 0, total_approved: 0, decline_reason: null, hold_reason: null, cancel_reason: null, discharge_note: false, discharge_note_text: null, officers: [], notes: null, annual_review: null, bank_cancellation_letter: false, created_at: iso(60), updated_at: iso(5) }, o);
    const applications = [
        A({ company: companies[0].name, bank: 'Maybank', bfr: '6.65', type_facility: 'TERM LOAN', name_facility: 'Term Financing-i', status: 'REVIEW BY BANK', progress: 70, total_requested: 2500000, app_details: 'Pembiayaan untuk membeli mesin pembungkusan baharu di kilang Shah Alam.', date_doc_sent: day(24), date_doc_sent_note: 'Hantar penyata bank 6 bulan dan akaun beraudit 2025 kepada En. Hafiz (RM Maybank).', date_followup: day(5), date_followup_note: 'Call En. Hafiz. Bank minta management account terkini, akan follow up minggu depan.', officers: [{ name: 'Hafiz Rahman', position: 'Relationship Manager', contact: '012-3456789', office: 'BRANCH' }], created_at: iso(40) }),
        A({ company: companies[1].name, bank: 'CIMB Bank', bfr: '6.60', type_facility: 'OVERDRAFT', name_facility: 'Business Overdraft', status: 'IN FORCE', progress: 100, total_requested: 1000000, total_approved: 1000000, collateral: collaterals[1].name, date_doc_sent: day(80), date_followup: day(60), created_at: iso(120) }),
        A({ company: companies[2].name, bank: 'Bank Islam', bfr: '6.62', type_facility: 'TRADE FINANCING', name_facility: 'Trade Line-i', status: 'PREPARATION DOC BY FINANCE', progress: 30, total_requested: 800000, date_followup: day(3), date_followup_note: 'Finance sedang siapkan cash flow projection.', created_at: iso(20) }),
        A({ company: companies[3].name, bank: 'Bank Muamalat', bfr: '6.70', type_facility: 'CAPITAL FINANCING', name_facility: 'Working Capital-i', status: 'DECLINED BY BANK', progress: 100, total_requested: 1500000, decline_reason: 'Aliran tunai tidak mencukupi untuk menampung bayaran balik', created_at: iso(150) }),
        A({ company: companies[4].name, category: 'PROPERTY', property_detail: 'Lot 12, Jalan Perindustrian 3, Bangi', bank: 'RHB Bank', bfr: '6.55', type_facility: 'TERM LOAN', name_facility: 'Property Financing', status: 'IN FORCE', progress: 100, total_requested: 3200000, total_approved: 3000000, collateral: collaterals[1].name, created_at: iso(200) }),
        A({ company: companies[5].name, bank: 'AmBank', bfr: '6.64', type_facility: 'ASSET FINANCING', name_facility: 'Hire Purchase Vessel', status: 'ON HOLD', progress: 40, total_requested: 1800000, hold_reason: 'Menunggu laporan penilaian kapal daripada penilai.', created_at: iso(35) }),
        A({ company: companies[0].name, bank: 'CIMB Bank', bfr: '6.60', type_facility: 'OVERDRAFT', name_facility: 'Overdraft-i', status: 'IN FORCE', progress: 100, total_requested: 500000, total_approved: 500000, year_application: 2025, created_at: iso(330) }),
        A({ company: companies[1].name, bank: 'Maybank', bfr: '6.65', type_facility: 'TERM LOAN', name_facility: 'Term Loan Expansion', status: 'IN PROGRESS', progress: 50, total_requested: 2000000, created_at: iso(25), date_followup: day(18) }),
        A({ company: companies[2].name, bank: 'RHB Bank', bfr: '6.55', type_facility: 'OVERDRAFT', name_facility: 'Overdraft', status: 'DISCHARGED', progress: 100, total_requested: 300000, total_approved: 300000, discharge_note: true, discharge_note_text: 'Surat discharge diterima 3 Dis 2026.', year_application: 2025, created_at: iso(400) }),
        A({ company: companies[3].name, bank: 'Bank Islam', bfr: '6.62', type_facility: 'TERM LOAN', name_facility: 'Term Financing-i', status: 'SUBMISSION DOC TO BANK', progress: 60, total_requested: 1200000, created_at: iso(15), date_doc_sent: day(2) }),
        A({ company: companies[4].name, bank: 'Bank Muamalat', bfr: '6.70', type_facility: 'CAPITAL FINANCING', name_facility: 'Capital Financing-i', status: 'DECLINED BY COMPANY', progress: 100, total_requested: 900000, decline_reason: 'Kadar keuntungan terlalu tinggi berbanding tawaran bank lain', bank_cancellation_letter: true, bank_cancellation_letter_path: 'https://example.com/surat-pembatalan.pdf', bank_cancellation_letter_name: 'surat-pembatalan.pdf', created_at: iso(90) }),
        A({ company: companies[5].name, bank: 'Maybank', bfr: '6.65', type_facility: 'TRADE FINANCING', name_facility: 'Trade Financing', status: 'CANCELLED BY BANK', progress: 100, total_requested: 700000, cancel_reason: 'Syarikat tidak memenuhi syarat dokumen dalam tempoh 60 hari', created_at: iso(110) }),
        A({ company: companies[0].name, bank: 'AmBank', bfr: '6.64', type_facility: 'ASSET FINANCING', name_facility: 'Asset Financing Lorry', category: 'ASSET', status: 'IN FORCE', progress: 100, total_requested: 450000, total_approved: 450000, collateral: collaterals[2].name, created_at: iso(250) })
    ];
    applications.forEach(a => { a.collateral_id = (collaterals.find(c => c.name === a.collateral) || {}).id || null; });
    const main = applications[0];
    const history = [
        { id: 5, application_id: main.id, field_name: 'date_followup', previous_date: day(12), new_date: day(5), source: 'change', recorded_at: iso(5), recorded_by_email: 'aina@syarikat.com.my', note: main.date_followup_note },
        { id: 4, application_id: main.id, field_name: 'date_followup', previous_date: day(20), new_date: day(12), source: 'change', recorded_at: iso(12), recorded_by_email: 'aina@syarikat.com.my', note: 'Email En. Hafiz untuk status. Menunggu jawapan.' },
        { id: 3, application_id: main.id, field_name: 'date_doc_sent', previous_date: null, new_date: day(24), source: 'change', recorded_at: iso(24), recorded_by_email: 'aina@syarikat.com.my', note: main.date_doc_sent_note },
        { id: 2, application_id: main.id, field_name: 'date_followup', previous_date: null, new_date: day(20), source: 'change', recorded_at: iso(20), recorded_by_email: 'aina@syarikat.com.my', note: 'Meeting pertama dengan bank. Bank terangkan syarat dokumen.' }
    ].map(h => Object.assign({ deleted_at: null, edited_at: null, edited_by_email: null }, h));

    const pending1 = { id: uid(), entity: 'application', action: 'UPDATE', record_id: applications[7].id, payload: { status: 'REVIEW BY BANK', progress: 70, date_doc_sent: day(1), date_doc_sent_note: 'Dokumen lengkap dihantar ke Maybank cawangan Shah Alam.' }, before_payload: applications[7], summary: 'Kemas kini status selepas hantar dokumen', status: 'PENDING', requested_by: 'u-staff', requested_by_email: 'aina@syarikat.com.my', created_at: iso(1) };
    const newApp = A({ company: companies[5].name, bank: 'Bank Islam', bfr: '6.62', type_facility: 'TERM LOAN', name_facility: 'Term Financing-i Vessel', status: 'PENDING', progress: 10, total_requested: 2200000, app_details: 'Pembiayaan kapal tunda baharu.' });
    delete newApp.id;
    const pending2 = { id: uid(), entity: 'application', action: 'CREATE', record_id: null, payload: newApp, before_payload: null, summary: 'Permohonan baharu', status: 'PENDING', requested_by: 'u-staff', requested_by_email: 'aina@syarikat.com.my', created_at: iso(0.2) };
    const done1 = { id: uid(), entity: 'application', action: 'UPDATE', record_id: applications[2].id, payload: { status: 'PREPARATION DOC BY FINANCE', progress: 30 }, before_payload: applications[2], summary: 'Tukar status', status: 'APPROVED', requested_by: 'u-staff', requested_by_email: 'aina@syarikat.com.my', reviewed_by: 'u-admin', reviewed_by_email: 'admin@syarikat.com.my', review_notes: 'Ok, sahkan dengan finance.', created_at: iso(6), reviewed_at: iso(5.8) };
    const done2 = { id: uid(), entity: 'application', action: 'UPDATE', record_id: applications[5].id, payload: { total_requested: 2800000 }, before_payload: applications[5], summary: 'Tukar jumlah dipohon', status: 'REJECTED', requested_by: 'u-staff', requested_by_email: 'aina@syarikat.com.my', reviewed_by: 'u-admin', reviewed_by_email: 'admin@syarikat.com.my', review_notes: 'Jumlah tidak sepadan dengan surat tawaran.', created_at: iso(9), reviewed_at: iso(8.5) };

    const pending3 = { id: uid(), entity: 'bank', action: 'UPDATE', record_id: banks[4].id, payload: { name: banks[4].name, bfr_current: 6.45, bfr_previous: 6.55 }, before_payload: banks[4], summary: 'Update bank: RHB Bank', status: 'PENDING', requested_by: 'u-staff', requested_by_email: 'aina@syarikat.com.my', created_at: iso(0.5) };

    const pageKeys = ['dashboard', 'applications', 'attachments', 'companies', 'banks', 'reports', 'bos_review', 'review_history', 'audit_trail', 'collateral', 'settings'];
    const staffAllowed = { review_history: false, audit_trail: false, settings: false };
    const db = {
        companies, banks, collaterals, applications,
        application_date_history: history,
        change_requests: [pending2, pending1, pending3, done1, done2],
        profiles: [{ id: 'u-admin', email: users.super_admin.email, role: 'super_admin', created_at: iso(400) }, { id: 'u-hod', email: users.hod.email, role: 'hod', can_review: false, created_at: iso(350) }, { id: 'u-staff', email: users.staff.email, role: 'staff', can_review: false, created_at: iso(300) }, { id: 'u-checker', email: users.checker.email, role: 'staff', can_review: true, created_at: iso(100) }],
        page_permissions: [
            ...pageKeys.map(k => ({ id: uid(), role: 'staff', page_key: k, is_allowed: staffAllowed[k] !== false, updated_at: iso(30) })),
            ...pageKeys.map(k => ({ id: uid(), role: 'hod', page_key: k, is_allowed: staffAllowed[k] !== false || k === 'review_history', updated_at: iso(30) }))
        ],
        chart_visibility: [['chart-status-donut', 'Application Status'], ['chart-bank-bar', 'Applications by Bank'], ['chart-company-hbar', 'Top 10 Companies — Requested vs Approved'], ['chart-decline-bar', 'Decline Reasons']].map(([chart_key, chart_label]) => ({ id: uid(), chart_key, chart_label, is_visible: true })),
        bos_review: [],
        audit_events: [
            { id: 3, occurred_at: iso(5.8), transaction_id: '901', actor_id: 'u-admin', actor_email: users.super_admin.email, actor_role: 'super_admin', source_table: 'change_requests', entity: 'application', record_id: applications[2].id, request_id: done1.id, action: 'APPROVED', summary: 'Tukar status', field_changes: { status: { before: 'PENDING', after: 'APPROVED', before_present: true, after_present: true } }, before_snapshot: { ...done1, status: 'PENDING' }, after_snapshot: done1 },
            { id: 2, occurred_at: iso(5.8), transaction_id: '901', actor_id: 'u-admin', actor_email: users.super_admin.email, actor_role: 'super_admin', source_table: 'applications', entity: 'application', record_id: applications[2].id, action: 'UPDATED', summary: 'Trade Line-i', field_changes: { status: { before: 'IN PROGRESS', after: 'PREPARATION DOC BY FINANCE', before_present: true, after_present: true }, progress: { before: 20, after: 30, before_present: true, after_present: true } }, before_snapshot: { ...applications[2], status: 'IN PROGRESS', progress: 20 }, after_snapshot: applications[2] },
            { id: 1, occurred_at: iso(6), transaction_id: '900', actor_id: 'u-staff', actor_email: users.staff.email, actor_role: 'staff', source_table: 'change_requests', entity: 'application', record_id: applications[2].id, request_id: done1.id, action: 'SUBMITTED', summary: 'Tukar status', field_changes: {}, before_snapshot: null, after_snapshot: { ...done1, status: 'PENDING' } }
        ]
    };

    const ok = (data, extra = {}) => Promise.resolve(Object.assign({ data, error: null }, extra));
    function query(table) {
        const st = { filters: [], order: null, range: null, single: false, maybe: false, op: 'select', values: null, count: false };
        const rows = () => (db[table] = db[table] || []);
        const match = r => st.filters.every(f => f(r));
        const run = () => {
            if (st.op === 'insert') {
                const ins = (Array.isArray(st.values) ? st.values : [st.values]).map(v => Object.assign({ id: uid(), created_at: new Date().toISOString() }, v));
                rows().push(...ins);
                return finish(ins);
            }
            if (st.op === 'update') {
                const changed = rows().filter(match);
                changed.forEach(r => Object.assign(r, st.values));
                return finish(changed);
            }
            if (st.op === 'delete') {
                const keep = rows().filter(r => !match(r));
                const gone = rows().filter(match);
                db[table] = keep;
                return finish(gone);
            }
            let out = rows().filter(match);
            if (st.order) out = [...out].sort((a, b) => { const x = a[st.order.col], y = b[st.order.col]; const c = x === y ? 0 : (x ?? '') > (y ?? '') ? 1 : -1; return st.order.asc ? c : -c; });
            const total = out.length;
            if (st.range) out = out.slice(st.range[0], st.range[1] + 1);
            return finish(out, st.count ? { count: total } : {});
        };
        const finish = (out, extra = {}) => {
            const copy = JSON.parse(JSON.stringify(out));
            if (st.single) return copy.length ? ok(copy[0], extra) : Promise.resolve({ data: null, error: { message: 'Row not found' } });
            if (st.maybe) return ok(copy[0] || null, extra);
            return ok(copy, extra);
        };
        const b = {
            select(_c, opts) { if (opts && opts.count) st.count = true; return b; },
            eq(c, v) { st.filters.push(r => String(r[c]) === String(v)); return b; },
            neq(c, v) { st.filters.push(r => String(r[c]) !== String(v)); return b; },
            in(c, v) { st.filters.push(r => v.map(String).includes(String(r[c]))); return b; },
            is(c, v) { st.filters.push(r => (r[c] ?? null) === v); return b; },
            ilike(c, v) { const t = String(v).replace(/%/g, '').toLowerCase(); st.filters.push(r => String(r[c] || '').toLowerCase().includes(t)); return b; },
            or() { return b; },
            gte(c, v) { st.filters.push(r => String(r[c]) >= String(v)); return b; },
            lte(c, v) { st.filters.push(r => String(r[c]) <= String(v)); return b; },
            not() { return b; },
            filter() { return b; },
            order(col, o = {}) { if (!st.order) st.order = { col, asc: o.ascending !== false }; return b; },
            range(a, z) { st.range = [a, z]; return b; },
            limit(n) { st.range = [0, n - 1]; return b; },
            single() { st.single = true; return b; },
            maybeSingle() { st.maybe = true; return b; },
            insert(v) { st.op = 'insert'; st.values = v; return b; },
            upsert(v) { st.op = 'insert'; st.values = v; return b; },
            update(v) { st.op = 'update'; st.values = v; return b; },
            delete() { st.op = 'delete'; return b; },
            then(res, rej) { return run().then(res, rej); }
        };
        return b;
    }
    const client = {
        from: query,
        rpc(name) {
            if (name === 'submit_application_edit') return ok(role === 'super_admin' ? { status: 'APPROVED', id: null } : { status: 'PENDING', id: uid() });
            return ok(null);
        },
        auth: {
            getSession: () => ok({ session: me ? { user: me, access_token: 'mock' } : null }),
            signInWithPassword: () => ok({ session: { user: me } }),
            signOut: () => ok(null),
            signUp: () => ok({ user: { id: uid() } })
        },
        storage: { from: () => ({ upload: () => ok({ path: 'x' }), getPublicUrl: () => ({ data: { publicUrl: 'https://example.com/x.pdf' } }) }) }
    };
    window.supabase = { createClient: () => client };
})();
