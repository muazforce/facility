Object.assign(App, {
    async renderCompanies(el) {
        const stats = await DB.getDashboardStats();
        let dbCompanies = await DB.fetchCompanies();
        const dbNames = new Set(dbCompanies.map(c => c.name.toLowerCase()));

        for (const name of Object.keys(stats.companyTotals || {})) {
            if (!dbNames.has(name.toLowerCase())) {
                try {
                    const inserted = await DB.insertCompany(name);
                    dbCompanies.push(inserted);
                    dbNames.add(name.toLowerCase());
                } catch (err) {
                }
            }
        }

        const renderPage = () => {
            const companyMap = {};
            dbCompanies.forEach(c => { companyMap[c.name] = { ...c, requested: 0, approved: 0, done: 0, pending: 0, declined: 0 }; });
            Object.entries(stats.companyTotals || {}).forEach(([name, d]) => {
                if (companyMap[name]) {
                    companyMap[name].requested = d.requested;
                    companyMap[name].approved = d.approved;
                    companyMap[name].done = d.done;
                    companyMap[name].pending = d.pending;
                    companyMap[name].declined = d.declined;
                }
            });
            const entries = Object.values(companyMap).sort((a, b) => a.name.localeCompare(b.name));
            const totalRequested = entries.reduce((s, d) => s + d.requested, 0);
            const totalApproved = entries.reduce((s, d) => s + d.approved, 0);

            el.innerHTML = `
                <div class="module-header-bar">
                    <div class="module-title-wrap">
                        <h2>Companies</h2>
                        <p>All client companies and their financing performance statistics</p>
                    </div>
                    <div class="summary-pills-bar">
                        <div class="pill-stat">
                            <span class="pill-stat-label">Total Companies</span>
                            <span class="pill-stat-val">${entries.length}</span>
                        </div>
                        <div class="pill-stat">
                            <span class="pill-stat-label">Total Requested</span>
                            <span class="pill-stat-val">${UI.formatCurrency(totalRequested)}</span>
                        </div>
                        <div class="pill-stat">
                            <span class="pill-stat-label">Total Approved</span>
                            <span class="pill-stat-val">${UI.formatCurrency(totalApproved)}</span>
                        </div>
                    </div>
                </div>

                <div class="filter-bar" style="margin-bottom:20px">
                    <input type="text" id="company-search" placeholder="Search company name..." />
                    <button class="btn-primary" id="btn-add-company-page">${this.icons.plus} Add Company</button>
                </div>

                <div class="company-card-grid" id="company-grid">
                    ${entries.map(d => {
                        const initials = d.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'CO';
                        const successRate = d.requested > 0 ? Math.round((d.approved / d.requested) * 100) : (d.done > 0 ? 100 : 0);
                        const appCount = d.done + d.pending + d.declined;
                        return `
                        <div class="company-card" data-company="${d.name}" data-id="${d.id || ''}">
                            <div class="company-card-top">
                                <div class="avatar-badge">${initials}</div>
                                <div class="company-card-meta">
                                    <div class="company-card-title">${d.name}</div>
                                    <div class="company-card-sub">${d.done} Approved / ${appCount} Apps</div>
                                </div>
                                <span class="badge ${successRate >= 50 ? 'done' : 'progress'}">${successRate}%</span>
                                <button class="btn-danger btn-xs" data-delete-company="${d.id}" title="Delete Company" style="margin-left:6px">${this.icons.trash}</button>
                            </div>
                            <div class="company-card-stats">
                                <div class="company-stat-item">
                                    <span class="company-stat-label">Requested</span>
                                    <span class="company-stat-val">${UI.formatCurrency(d.requested)}</span>
                                </div>
                                <div class="company-stat-item" style="text-align:right">
                                    <span class="company-stat-label">Approved</span>
                                    <span class="company-stat-val" style="color:var(--green)">${UI.formatCurrency(d.approved)}</span>
                                </div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>

                <div class="modal-overlay" id="modal-add-company-page">
                    <div class="modal" style="max-width:400px">
                        <div class="modal-header">
                            <h2>Add Company</h2>
                            <button class="modal-close" onclick="UI.closeModal('modal-add-company-page')">&times;</button>
                        </div>
                        <form id="add-company-page-form" onsubmit="return false">
                            <div class="modal-body">
                                <div class="form-group">
                                    <label>Company Name</label>
                                    <input name="new_company_name" placeholder="Enter company name" required />
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn-secondary" onclick="UI.closeModal('modal-add-company-page')">Cancel</button>
                                <button type="submit" class="btn-primary" id="btn-save-company-page">Add Company</button>
                            </div>
                        </form>
                    </div>
                </div>`;

            document.getElementById('company-search')?.addEventListener('input', (e) => {
                const q = e.target.value.toLowerCase();
                document.querySelectorAll('.company-card').forEach(card => {
                    const name = card.dataset.company.toLowerCase();
                    card.style.display = name.includes(q) ? '' : 'none';
                });
            });

            document.querySelectorAll('.company-card').forEach(card => {
                card.addEventListener('click', (e) => {
                    if (e.target.closest('[data-delete-company]')) return;
                    const company = card.dataset.company;
                    window.location.hash = 'applications|' + encodeURIComponent(company);
                });
            });

            document.querySelectorAll('[data-delete-company]').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const id = btn.dataset.deleteCompany;
                    if (!id) return;
                    const company = dbCompanies.find(c => c.id === id);
                    if (!company) return;
                    const terminalStatuses = ['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED', 'DECLINED', 'DECLINED BY BANK', 'DECLINED BY COMPANY', 'DECLINED BY BOSS', 'CANCELLED BY BANK'];
                    const companyApps = (stats.apps || []).filter(a => a.company?.toLowerCase() === company.name.toLowerCase());
                    const hasNonTerminal = companyApps.some(a => !terminalStatuses.includes(a.status));
                    if (hasNonTerminal) {
                        UI.showToast('Cannot delete: company has active or pending applications', 'error');
                        return;
                    }
                    const confirmed = await UI.confirmDialog(`Delete "${company.name}"?`, 'Delete Company');
                    if (!confirmed) return;
                    try {
                        const res = await DB.saveChange('company', 'DELETE', id, {}, `Delete company: ${company.name}`);
                        UI.showToast(res.queued ? 'Company deletion submitted for HOD review. Track it in My Requests.' : 'Company deleted', 'success');
                        App.renderCompanies(el);
                    } catch (err) {
                        UI.showToast('Error deleting company: ' + UI.errorMessage(err), 'error');
                    }
                });
            });

            document.getElementById('btn-add-company-page').addEventListener('click', () => {
                document.getElementById('add-company-page-form').reset();
                UI.openModal('modal-add-company-page');
            });

            document.getElementById('add-company-page-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const nameInput = document.querySelector('#add-company-page-form [name="new_company_name"]');
                const companyName = nameInput.value.trim();
                if (!companyName) return;
                const exists = dbCompanies.some(c => c.name.toLowerCase() === companyName.toLowerCase());
                if (exists) {
                    UI.showToast('Company already exists', 'error');
                    return;
                }
                try {
                    const res = await DB.saveChange('company', 'CREATE', null, { name: companyName }, `New company: ${companyName}`);
                    UI.closeModal('modal-add-company-page');
                    UI.showToast(res.queued ? `Company "${companyName}" submitted for HOD review. Track it in My Requests.` : `Company "${companyName}" added`, 'success');
                    App.renderCompanies(el);
                } catch (err) {
                    UI.showToast('Error adding company: ' + UI.errorMessage(err), 'error');
                }
            });
        };

        renderPage();
    }
});
