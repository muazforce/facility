Object.assign(App, {
    parseApplicationLink(param, collaterals) {
        const link = { collateral: null, statuses: null, statusLabel: '', facility: null, bank: '', search: '' };
        if (!param) return link;

        const separator = param.indexOf(':');
        const type = separator === -1 ? '' : param.slice(0, separator);
        const value = param.slice(separator + 1);

        switch (type) {
            case 'collateral':
                link.collateral = collaterals.find(c => c.id === value) || null;
                break;
            case 'group': {
                const key = decodeURIComponent(value);
                link.statuses = ApplicationStatus.groups[key] || null;
                link.statusLabel = ApplicationStatus.groupLabels[key] || key;
                break;
            }
            case 'status':
                link.statusLabel = decodeURIComponent(value);
                link.statuses = [link.statusLabel];
                break;
            case 'facility':
                link.facility = decodeURIComponent(value);
                break;
            case 'bank':
                link.bank = decodeURIComponent(value);
                break;
            case 'company':
                link.search = decodeURIComponent(value);
                break;
            default:
                link.search = decodeURIComponent(param);
        }
        return link;
    },

    async renderApplications(el, param) {
        const banks = await DB.fetchBanks();
        const companies = (await DB.fetchCompanies()).map(c => c.name);
        const collaterals = await DB.fetchCollaterals();
        const link = this.parseApplicationLink(param, collaterals);

        el.innerHTML = this.applicationsPageHtml({ bankNames: banks.map(b => b.name), companies, collaterals, link });
        if (link.bank) document.getElementById('filter-bank').value = link.bank;
        if (link.search) document.getElementById('app-search').value = link.search;

        const loadApps = async () => {
            const filters = {};
            const search = document.getElementById('app-search')?.value;
            if (search) filters.search = search;
            const status = document.getElementById('filter-status')?.value;
            if (status) filters.status = status;
            const bank = document.getElementById('filter-bank')?.value;
            if (bank) filters.bank = bank;
            const year = document.getElementById('filter-year')?.value;
            if (year) filters.year = year;
            const category = document.getElementById('filter-category')?.value;
            if (category) filters.category = category;
            if (link.collateral) filters.collateral_id = link.collateral.id;

            let apps = await DB.fetchApplications(filters);
            apps.sort((a, b) => ApplicationStatus.sortRank(a.status) - ApplicationStatus.sortRank(b.status));
            if (link.statuses) apps = apps.filter(a => link.statuses.includes(a.status));
            if (link.facility) apps = apps.filter(a => (a.type_facility || '') === link.facility);
            const container = document.getElementById('apps-table-container');
            container.innerHTML = '';
            const table = UI.renderTable(apps,
                [
                    { label: 'Company', render: (v, r) => `<strong style="color:var(--text-1)">${r.company || '-'}</strong>` },
                    { label: 'Bank', render: (v, r) => r.bank || '-' },
                    { label: 'Type', render: (v, r) => `<span style="font-size:11px">${r.type_facility || '-'}</span>` },
                    { label: 'Facility', render: (v, r) => r.name_facility || '-' },
                    { label: 'Collateral', render: (v, r) => r.collateral ? `<span style="font-size:11px">${r.collateral}</span>` : '-' },
                    { label: 'Requested', render: (v, r) => `<span style="font-family:var(--font-mono);font-size:11.5px">${UI.formatCurrency(r.total_requested)}</span>` },
                    { label: 'Approved', render: (v, r) => `<span style="font-family:var(--font-mono);font-size:11.5px;color:var(--green);font-weight:600">${UI.formatCurrency(r.total_approved)}</span>` },
                    { label: 'Fixed Deposit', render: (v, r) => r.fixed_deposit ? `<span style="font-family:var(--font-mono);font-size:11px">${r.fixed_deposit}</span>` : '-' },
                    { label: 'Status', render: (v, r) => UI.statusBadge(r.status) },
                    { label: 'Reason', render: (v, r) => {
                        if (ApplicationStatus.needsHoldReason(r.status)) return r.hold_reason || '-';
                        if (ApplicationStatus.isDeclined(r.status)) return r.decline_reason || '-';
                        if (r.status === 'CANCELLED BY BANK') return r.cancel_reason || '-';
                        if (r.status === 'DISCHARGED' || r.status === 'SETTLED') return (r.discharge_note === true || r.discharge_note === 'true') ? (r.discharge_note_text || 'Discharge note issued') : '-';
                        return '-';
                    }},
                    { label: 'Progress', render: (v, r) => UI.progressHtml(r.progress, r.status) }
                ],
                (row) => {
                    const div = document.createElement('div');
                    div.style.cssText = 'display:flex;gap:2px';
                    const viewBtn = document.createElement('button');
                    viewBtn.className = 'btn-secondary btn-xs';
                    viewBtn.textContent = 'View';
                    viewBtn.onclick = () => this.openApplicationDetail(row, { onChange: loadApps });
                    const editBtn = document.createElement('button');
                    editBtn.className = 'btn-secondary btn-xs';
                    editBtn.innerHTML = App.icons.edit;
                    editBtn.title = 'Edit';
                    editBtn.onclick = () => form.openEdit(row);
                    const delBtn = document.createElement('button');
                    delBtn.className = 'btn-danger btn-xs';
                    delBtn.innerHTML = App.icons.trash;
                    delBtn.title = 'Delete';
                    delBtn.onclick = () => deleteApp(row);
                    div.appendChild(viewBtn);
                    div.appendChild(editBtn);
                    div.appendChild(delBtn);
                    return div;
                }
            );
            container.innerHTML = '';
            container.appendChild(table);
        };

        const deleteApp = async (row) => {
            const confirmed = await UI.confirmDialog('Are you sure you want to delete this application? This action cannot be undone.', 'Delete Application');
            if (!confirmed) return;
            try {
                const res = await DB.saveChange('application', 'DELETE', row.id, {},
                    `Delete application: ${row.company || '-'} — ${row.type_facility || '-'}`);
                UI.showToast(res.queued ? 'Deletion submitted for HOD review. Track it in My Requests.' : 'Application deleted successfully', 'success');
                loadApps();
            } catch (err) {
                UI.showToast('Error deleting: ' + UI.errorMessage(err), 'error');
            }
        };

        const form = this.createApplicationForm({ banks, onSaved: loadApps });
        document.getElementById('btn-add-app').addEventListener('click', form.openNew);

        ['app-search', 'filter-status', 'filter-bank', 'filter-year', 'filter-category'].forEach(id => {
            document.getElementById(id).addEventListener('input', loadApps);
            document.getElementById(id).addEventListener('change', loadApps);
        });

        ['btn-clear-collateral-filter', 'btn-clear-status-filter', 'btn-clear-facility-filter'].forEach(id => {
            document.getElementById(id)?.addEventListener('click', () => { window.location.hash = 'applications'; });
        });

        loadApps();
    }
});
