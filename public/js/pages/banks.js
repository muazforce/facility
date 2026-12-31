Object.assign(App, {
    async renderBanks(el) {
        const { bankStats, banks } = await DB.getBankStats();
        const entries = Object.entries(bankStats || {}).sort((a, b) => (a[1].bfr_current || 0) - (b[1].bfr_current || 0));

        el.innerHTML = `
            <p class="page-subtitle">Bank BFR rates and performance${UI.helpTip('Base Financing Rate: the bank\'s base rate. The profit rate is usually BFR plus a margin, e.g. BFR + 1%.')}</p>
            <div class="grid-2" style="margin-bottom:24px">
                <div class="card"><div class="card-header"><div class="card-header-title">BFR Comparison</div></div><div class="card-body"><div class="chart-container" id="chart-bfr"></div></div></div>
                <div class="card"><div class="card-header"><div class="card-header-title">Bank Success Rate</div></div><div class="card-body"><div class="chart-container" id="chart-bank-success"></div></div></div>
            </div>
            <div class="card">
                <div class="card-header">
                    <div class="card-header-title">All Banks</div>
                    <button class="btn-primary btn-sm" id="btn-add-bank">${this.icons.plus} Add Bank</button>
                </div>
                <div class="card-body" id="banks-table-container"></div>
            </div>
            <div class="modal-overlay" id="modal-bank">
                <div class="modal" style="max-width:480px">
                    <div class="modal-header">
                        <h2 id="modal-bank-title">New Bank</h2>
                        <button class="modal-close" onclick="UI.closeModal('modal-bank')">&times;</button>
                    </div>
                    <form id="bank-form" onsubmit="return false">
                        <div class="modal-body">
                            <div class="form-group"><label>Bank Name</label><input name="name" required /></div>
                            <div class="form-row">
                                <div class="form-group"><label>BFR Current (%)</label><input name="bfr_current" type="number" step="0.01" /></div>
                                <div class="form-group"><label>BFR Previous (%)</label><input name="bfr_previous" type="number" step="0.01" /></div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn-secondary" onclick="UI.closeModal('modal-bank')">Cancel</button>
                            <button type="submit" class="btn-primary" id="btn-save-bank">Save Bank</button>
                        </div>
                    </form>
                </div>
            </div>`;

        Charts.barBankBfr('chart-bfr', banks);
        Charts.barBankSuccessRate('chart-bank-success', bankStats);

        const renderBankTable = () => {
            const container = document.getElementById('banks-table-container');
            container.innerHTML = '';
            const table = UI.renderTable(entries.map(([name, s]) => {
                const bank = banks.find(b => b.name === name);
                return { ...s, name, id: bank?.id };
            }),
                [
                    { label: 'Bank', render: (v, r) => `<strong style="color:var(--text-1)">${r.name || '-'}</strong>` },
                    { label: 'BFR Current', render: (v, r) => r.bfr_current ? `<span style="font-family:var(--font-mono);font-weight:700">${r.bfr_current.toFixed(2)}%</span>` : '-' },
                    { label: 'BFR Previous', render: (v, r) => r.bfr_previous ? `<span style="font-family:var(--font-mono);color:var(--text-3)">${r.bfr_previous.toFixed(2)}%</span>` : '-' },
                    { label: 'Applications', render: (v, r) => `<span style="font-family:var(--font-mono)">${r.count || 0}</span>` },
                    { label: 'Done', render: (v, r) => `<span style="font-family:var(--font-mono);color:var(--green)">${r.done || 0}</span>` },
                    { label: 'Declined', render: (v, r) => `<span style="font-family:var(--font-mono);color:var(--red)">${r.declined || 0}</span>` },
                    { label: 'Requested', render: (v, r) => UI.formatCurrency(r.requested) },
                    { label: 'Approved', render: (v, r) => `<span style="color:var(--green);font-weight:600">${UI.formatCurrency(r.approved)}</span>` }
                ],
                (row) => {
                    const div = document.createElement('div');
                    div.style.cssText = 'display:flex;gap:4px;justify-content:flex-end';
                    const editBtn = document.createElement('button');
                    editBtn.className = 'btn-secondary btn-xs';
                    editBtn.innerHTML = App.icons.edit;
                    editBtn.title = 'Edit Bank';
                    editBtn.onclick = () => openBankModal(row);
                    const delBtn = document.createElement('button');
                    delBtn.className = 'btn-danger btn-xs';
                    delBtn.innerHTML = App.icons.trash;
                    delBtn.title = 'Delete Bank';
                    delBtn.onclick = () => deleteBank(row);
                    div.appendChild(editBtn);
                    div.appendChild(delBtn);
                    return div;
                }
            );
            container.appendChild(table);
        };

        let editingBankId = null;

        const openBankModal = (row) => {
            editingBankId = row?.id || null;
            document.getElementById('modal-bank-title').textContent = editingBankId ? 'Edit Bank' : 'New Bank';
            document.getElementById('btn-save-bank').textContent = editingBankId ? 'Update Bank' : 'Save Bank';
            if (editingBankId) {
                UI.setFormData('bank-form', { name: row.name, bfr_current: row.bfr_current, bfr_previous: row.bfr_previous });
            } else {
                UI.resetForm('bank-form');
            }
            UI.openModal('modal-bank');
        };

        const deleteBank = async (row) => {
            const confirmed = await UI.confirmDialog(`Delete bank "${row.name}"? This action cannot be undone.`, 'Delete Bank');
            if (!confirmed) return;
            try {
                const res = await DB.saveChange('bank', 'DELETE', row.id, {}, `Delete bank: ${row.name}`);
                UI.showToast(res.queued ? 'Bank deletion submitted for HOD review. Track it in My Requests.' : 'Bank deleted successfully', 'success');
                App.renderBanks(el);
            } catch (err) {
                UI.showToast('Error deleting bank: ' + UI.errorMessage(err), 'error');
            }
        };

        document.getElementById('btn-add-bank').addEventListener('click', () => openBankModal({}));

        document.getElementById('bank-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const data = UI.getFormData('bank-form');
            const btn = document.getElementById('btn-save-bank');
            btn.disabled = true;
            btn.textContent = 'Saving...';
            try {
                const res = await DB.saveChange('bank', editingBankId ? 'UPDATE' : 'CREATE', editingBankId, data,
                    `${editingBankId ? 'Edit' : 'New'} bank: ${data.name || '-'}${data.bfr_current ? ' (BFR ' + data.bfr_current + '%)' : ''}`);
                UI.showToast(res.queued ? 'Bank change submitted for HOD review. Track it in My Requests.' : (editingBankId ? 'Bank updated successfully' : 'Bank added successfully'), 'success');
                UI.closeModal('modal-bank');
                App.renderBanks(el);
            } catch (err) {
                UI.showToast('Error: ' + UI.errorMessage(err), 'error');
            }
            btn.disabled = false;
            btn.textContent = editingBankId ? 'Update Bank' : 'Save Bank';
        });

        renderBankTable();
    }
});
