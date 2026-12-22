const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { publicDir } = require('./helpers/app-files.cjs');

const context = vm.createContext({ console: { error() {} } });
vm.runInContext(fs.readFileSync(path.join(publicDir, 'js/core/ui.js'), 'utf8') + '\nthis.UI = UI;', context);
const message = err => context.UI.errorMessage(err);
const admin = /contact the system admin/;

test('error messages shown to users hide technical details', () => {
    assert.equal(message(new Error('Review unavailable')), 'Review unavailable');
    assert.equal(message(new TypeError('Failed to fetch')), 'Could not connect. Check your internet connection and try again.');
    assert.equal(message({ code: '23505', message: 'duplicate key value violates unique constraint "banks_name_key"' }), 'This record already exists.');
    assert.equal(message({ code: '23503', message: 'update or delete on table "banks" violates foreign key constraint' }), 'This record is still used by other records, so it cannot be removed.');
    assert.equal(message({ code: '42501', message: 'new row violates row-level security policy for table "applications"' }), 'You do not have permission to do this.');
    assert.equal(message(new Error('JWT expired')), 'Your session has expired. Please log in again.');
    assert.match(message(new Error('relation "public.profiles" does not exist')), admin);
    assert.match(message(new Error("Cannot read properties of undefined (reading 'id')")), admin);
    assert.match(message(null), admin);
});
