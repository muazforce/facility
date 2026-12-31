Object.assign(App, {
    async renderCollaterals(el) {
        const collaterals = await DB.fetchCollaterals();

        const renderPage = () => {
            el.innerHTML = `
                <div class="module-header-bar">
                    <div class="module-title-wrap">
                        <h2>Collateral Types${UI.helpTip('What is pledged to secure the financing, e.g. SJPP guarantee, fixed deposit or property.')}</h2>
                        <p>Manage collateral types used across financing applications</p>
                    </div>
                    <div class="summary-pills-bar">
                        <div class="pill-stat">
                            <span class="pill-stat-label">Total Collateral Types</span>
                            <span class="pill-stat-val">${collaterals.length}</span>
                        </div>
                        <button class="btn-secondary" id="btn-export-collateral-csv" style="margin-right:6px">${this.icons['file-text']} Download CSV</button>
                        <button class="btn-primary" id="btn-add-collateral">${this.icons.plus} Add Collateral</button>
                    </div>
                </div>

                <div class="filter-bar" style="margin-bottom:20px">
                    <input type="text" id="collateral-search" placeholder="Search collateral name..." />
                </div>

                <div class="company-card-grid" id="collateral-grid">
                    ${collaterals.map(c => {
                        const initials = c.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'CO';
                        return `
                        <div class="company-card" data-collateral-id="${c.id}" data-collateral-name="${c.name}">
                            <div class="company-card-top">
                                <div class="avatar-badge" style="background:var(--primary-light);color:var(--primary)">${initials}</div>
                                <div class="company-card-meta">
                                    <div class="company-card-title">${c.name}</div>
                                    <div class="company-card-sub">${c.description || 'No description'}</div>
                                </div>
                                <button class="btn-danger btn-xs" data-delete-collateral="${c.id}" title="Delete Collateral" style="margin-left:6px">${this.icons.trash}</button>
                            </div>
                            <div class="company-card-footer" style="padding-top:8px;display:flex;gap:8px;border-top:1px solid var(--border);margin-top:8px">
                                <button class="btn-secondary btn-xs" data-edit-collateral="${c.id}" style="flex:1">${this.icons.edit} Edit</button>
                                <button class="btn-primary btn-xs" data-view-apps="${c.id}" style="flex:1">View Applications</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>

                <div class="modal-overlay" id="modal-collateral">
                    <div class="modal" style="max-width:480px">
                        <div class="modal-header">
                            <h2 id="modal-collateral-title">Add Collateral</h2>
                            <button class="modal-close" onclick="UI.closeModal('modal-collateral')">&times;</button>
                        </div>
                        <form id="collateral-form" onsubmit="return false">
                            <div class="modal-body">
                                <div class="form-group">
                                    <label>Collateral Name</label>
                                    <input name="name" placeholder="e.g. 80% SJPP, 20% FD" required />
                                </div>
                                <div class="form-group">
                                    <label>Description (optional)</label>
                                    <input name="description" placeholder="e.g. SJPP guarantee with FD top-up" />
                                </div>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn-secondary" onclick="UI.closeModal('modal-collateral')">Cancel</button>
                                <button type="submit" class="btn-primary" id="btn-save-collateral">Save</button>
                            </div>
                        </form>
                    </div>
                </div>`;

            let editingCollateralId = null;

            document.getElementById('collateral-search')?.addEventListener('input', (e) => {
                const q = e.target.value.toLowerCase();
                document.querySelectorAll('#collateral-grid .company-card').forEach(card => {
                    const name = card.dataset.collateralName.toLowerCase();
                    card.style.display = name.includes(q) ? '' : 'none';
                });
            });

            document.querySelectorAll('[data-view-apps]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.dataset.viewApps;
                    window.location.hash = 'applications|collateral:' + id;
                });
            });

            document.querySelectorAll('[data-edit-collateral]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.dataset.editCollateral;
                    const c = collaterals.find(x => x.id === id);
                    if (!c) return;
                    editingCollateralId = id;
                    document.getElementById('modal-collateral-title').textContent = 'Edit Collateral';
                    document.getElementById('btn-save-collateral').textContent = 'Update';
                    UI.setFormData('collateral-form', { name: c.name, description: c.description || '' });
                    UI.openModal('modal-collateral');
                });
            });

            document.querySelectorAll('[data-delete-collateral]').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    const id = btn.dataset.deleteCollateral;
                    const c = collaterals.find(x => x.id === id);
                    if (!c) return;
                    const confirmed = await UI.confirmDialog(`Delete collateral "${c.name}"? Applications using this collateral will be unlinked.`, 'Delete Collateral');
                    if (!confirmed) return;
                    try {
                        const res = await DB.saveChange('collateral', 'DELETE', id, {}, `Delete collateral: ${c.name}`);
                        UI.showToast(res.queued ? 'Collateral deletion submitted for HOD review. Track it in My Requests.' : 'Collateral deleted', 'success');
                        App.renderCollaterals(el);
                    } catch (err) {
                        UI.showToast('Error: ' + UI.errorMessage(err), 'error');
                    }
                });
            });

            document.getElementById('btn-export-collateral-csv').addEventListener('click', async () => {
                const headers = ['Name', 'Description', 'Created At'];
                const rows = collaterals.map(c => [c.name, c.description || '', c.created_at ? new Date(c.created_at).toLocaleDateString('en-GB') : '']);
                const csv = [headers.join(','), ...rows.map(r => r.map(v => UI.csvEscape(String(v))).join(','))].join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `collateral_export_${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                UI.showToast('Collateral data exported', 'success');
            });

            document.getElementById('btn-add-collateral').addEventListener('click', () => {
                editingCollateralId = null;
                document.getElementById('modal-collateral-title').textContent = 'Add Collateral';
                document.getElementById('btn-save-collateral').textContent = 'Save';
                document.getElementById('collateral-form').reset();
                UI.openModal('modal-collateral');
            });

            document.getElementById('collateral-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const data = UI.getFormData('collateral-form');
                const btn = document.getElementById('btn-save-collateral');
                btn.disabled = true;
                btn.textContent = 'Saving...';
                try {
                    const res = await DB.saveChange('collateral', editingCollateralId ? 'UPDATE' : 'CREATE', editingCollateralId, data,
                        `${editingCollateralId ? 'Edit' : 'New'} collateral: ${data.name || '-'}`);
                    UI.showToast(res.queued ? 'Collateral change submitted for HOD review. Track it in My Requests.' : (editingCollateralId ? 'Collateral updated' : 'Collateral added'), 'success');
                    UI.closeModal('modal-collateral');
                    App.renderCollaterals(el);
                } catch (err) {
                    UI.showToast('Error: ' + UI.errorMessage(err), 'error');
                }
                btn.disabled = false;
                btn.textContent = editingCollateralId ? 'Update' : 'Save';
            });
        };

        renderPage();
    }
});
