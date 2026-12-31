const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readScripts } = require('./helpers/app-files.cjs');

const loadDb = () => {
    const context = vm.createContext({});
    vm.runInContext(readScripts('data') + '\nglobalThis.DB = DB;', context);
    return context.DB;
};

const apps = [
    { status: 'IN FORCE', company: 'A', year_application: 2026, date_doc_sent: '2026-01-10', total_requested: 100, total_approved: 100 },
    { status: 'DECLINED BY BANK', company: 'B', year_application: 2025, date_doc_sent: '2025-01-15', total_requested: 200 },
    { status: 'IN PROGRESS', company: 'C', year_application: 2026, date_updated: '2026-03-02', total_requested: 300 },
    { status: 'IN FORCE', company: 'D', year_application: 2023, total_requested: 400, total_approved: 400 },
    { status: 'PENDING', company: 'E', date_doc_sent: '2024-05-01', total_requested: 50 }
];

test('report period keeps only applications from the chosen years', () => {
    const DB = loadDb();
    assert.deepEqual(DB.filterApplicationsByYear(apps, { from: 2026, to: 2026 }).map(a => a.company), ['A', 'C']);
    assert.deepEqual(DB.filterApplicationsByYear(apps, { from: 2024, to: 2025 }).map(a => a.company), ['B', 'E']);
    assert.equal(DB.filterApplicationsByYear(apps).length, apps.length);
});

test('single-year report shows a monthly trend for that year', async () => {
    const DB = loadDb();
    const period = { from: 2026, to: 2026 };
    const stats = await DB.getDashboardStats(DB.filterApplicationsByYear(apps, period), period);
    assert.equal(stats.total, 2);
    assert.equal(stats.trend.byMonth, true);
    assert.deepEqual({ ...stats.trend.counts.Jan }, { total: 1, done: 1, declined: 0, requested: 100, approved: 100 });
    assert.equal(stats.trend.counts.Mar.total, 1);
});

test('multi-year report shows a yearly trend across the range', async () => {
    const DB = loadDb();
    const period = { from: 2023, to: 2026 };
    const stats = await DB.getDashboardStats(DB.filterApplicationsByYear(apps, period), period);
    assert.equal(stats.trend.byMonth, false);
    assert.deepEqual(Object.keys(stats.trend.counts), ['2023', '2024', '2025', '2026']);
    assert.equal(stats.trend.counts['2025'].declined, 1);
    assert.equal(stats.trend.counts['2026'].requested, 400);
    assert.equal(stats.trend.counts['2024'].total, 1);
});
