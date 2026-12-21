const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readScripts } = require('./helpers/app-files.cjs');

test('review by bank is selectable and counted as active, with legacy declines preserved', async () => {
    const app = readScripts('app');
    assert.equal((app.match(/<option>REVIEW BY BANK<\/option>/g) || []).length, 2);
    assert.ok(!app.includes('<option>DECLINED</option>'));
    const context = vm.createContext({});
    vm.runInContext(readScripts('data') + '\nglobalThis.DB = DB;', context);
    context.DB.fetchApplications = async () => [
        { status: 'REVIEW BY BANK', company: 'Example', total_requested: 100 },
        { status: 'DECLINED', company: 'Example', total_requested: 100 }
    ];
    const stats = await context.DB.getDashboardStats();
    assert.equal(stats.inProgress, 1);
    assert.equal(stats.declined, 1);
    assert.equal(stats.statusCount['REVIEW BY BANK'], 1);
    vm.runInContext(readScripts('ui') + '\nglobalThis.UI = UI;', context);
    assert.match(context.UI.statusBadge('REVIEW BY BANK'), /badge progress/);
    assert.match(context.UI.progressHtml(0, 'REVIEW BY BANK'), /70%/);
});
