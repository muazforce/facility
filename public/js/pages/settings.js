Object.assign(App, {
    async renderSettings(el) {
        const isSuperAdmin = Auth.isSuperAdmin();
        const email = Auth.getEmail();
        const initial = (email[0] || '?').toUpperCase();

        el.innerHTML = `
            <div class="module-header-bar">
                <div class="module-title-wrap">
                    <h2>Settings & Administration</h2>
                    <p>Manage account, user access roles, data backups, and dashboard preferences</p>
                </div>
            </div>

            <div class="settings-profile-card">
                <div class="avatar-badge user-avatar-xl">${initial}</div>
                <div class="settings-profile-info">
                    <div class="settings-profile-name">${email}</div>
                    <div class="settings-profile-email" id="settings-role-label">${isSuperAdmin ? 'Super Administrator' : UI.escapeHtml(Auth.getRoleLabel())}</div>
                </div>
                <button class="btn-secondary" onclick="Auth.logout()">Sign Out</button>
            </div>

            <div class="grid-2" style="margin-bottom:24px">
                <div class="card">
                    <div class="card-header"><div class="card-header-title">Data Backup & Export</div></div>
                    <div class="card-body">
                        <p style="font-size:13px;color:var(--text-2);margin-bottom:14px">Export all facility financing applications in CSV format for analysis or archiving.</p>
                        <button class="btn-primary" id="btn-settings-export">${this.icons['file-text']} Export All Data (CSV)</button>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header"><div class="card-header-title">System Overview</div></div>
                    <div class="card-body">
                        <p style="font-size:13px;color:var(--text-2);margin-bottom:14px">Active workspace version: <strong>1.0.0</strong> (White Corporate Theme)</p>
                        <span class="badge done"><span class="badge-dot"></span>System Operational</span>
                    </div>
                </div>
            </div>

            ${isSuperAdmin ? `
            <div class="card" style="margin-bottom:16px">
                <div class="card-header"><div class="card-header-title">Page Access Permissions</div>
                    <select id="admin-perm-role" aria-label="Role" style="width:auto;font-size:12px;padding:4px 28px 4px 8px">
                        <option value="staff">Staff</option>
                        <option value="hod">HOD</option>
                    </select>
                </div>
                <p class="form-hint" style="margin:12px 24px 0">HOD Review is not listed here. Only accounts that can approve can open it: HOD, Super Admin, and Staff ticked "Can approve (HOD)" on the Users page.</p>
                <div class="card-body" id="admin-page-permissions"></div>
            </div>
            <div class="card" style="margin-bottom:16px">
                <div class="card-header"><div class="card-header-title">Dashboard Chart Visibility</div>
                    <span style="font-size:11px;color:var(--text-muted)">Staff Role Visibility</span>
                </div>
                <div class="card-body" id="admin-chart-visibility"></div>
            </div>
            ` : ''}

            <div class="card">
                <div class="card-header"><div class="card-header-title">System Quick Metrics</div></div>
                <div class="card-body" id="settings-stats">
                    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px">
                        <div style="padding:16px;background:var(--surface);border-radius:8px;border:1px solid var(--border)">
                            <div style="font-size:11px;font-weight:600;color:var(--text-3);text-transform:uppercase;letter-spacing:0.04em">Total Apps</div>
                            <div style="font-size:22px;font-weight:700;color:var(--text-1);font-family:var(--font-mono);margin-top:4px" id="stat-total">-</div>
                        </div>
                        <div style="padding:16px;background:var(--surface);border-radius:8px;border:1px solid var(--border)">
                            <div style="font-size:11px;font-weight:600;color:var(--text-3);text-transform:uppercase;letter-spacing:0.04em">Companies</div>
                            <div style="font-size:22px;font-weight:700;color:var(--text-1);font-family:var(--font-mono);margin-top:4px" id="stat-companies">-</div>
                        </div>
                        <div style="padding:16px;background:var(--surface);border-radius:8px;border:1px solid var(--border)">
                            <div style="font-size:11px;font-weight:600;color:var(--text-3);text-transform:uppercase;letter-spacing:0.04em">Partner Banks</div>
                            <div style="font-size:22px;font-weight:700;color:var(--text-1);font-family:var(--font-mono);margin-top:4px" id="stat-banks">-</div>
                        </div>
                        <div style="padding:16px;background:var(--surface);border-radius:8px;border:1px solid var(--border)">
                            <div style="font-size:11px;font-weight:600;color:var(--text-3);text-transform:uppercase;letter-spacing:0.04em">Total Requested</div>
                            <div style="font-size:22px;font-weight:700;color:var(--text-1);font-family:var(--font-mono);margin-top:4px" id="stat-requested">-</div>
                        </div>
                    </div>
                </div>
            </div>`;

        try {
            const stats = await DB.getDashboardStats();
            const banks = await DB.fetchBanks();
            const companies = Object.keys(stats.companyTotals);
            document.getElementById('stat-total').textContent = stats.total;
            document.getElementById('stat-companies').textContent = companies.length;
            document.getElementById('stat-banks').textContent = banks.length;
            document.getElementById('stat-requested').textContent = UI.formatCurrency(stats.totalRequested);
        } catch (err) { UI.showToast('Could not load stats: ' + UI.errorMessage(err), 'error'); }

        if (isSuperAdmin) {
            this.loadAdminPagePermissions();
            this.loadAdminChartVisibility();
        }

        document.getElementById('btn-settings-export')?.addEventListener('click', async () => {
            try {
                const apps = await DB.fetchApplications();
                const headers = ['Company','Year','Bank','BFR','Type','Facility','Status','Requested','Approved','Progress','Decline Reason'];
                const rows = apps.map(a => [a.company, a.year_application, a.bank, a.bfr, a.type_facility, a.name_facility, a.status, a.total_requested, a.total_approved, a.progress, a.decline_reason]);
                const csv = [headers.join(','), ...rows.map(r => r.map(v => UI.csvEscape(v)).join(','))].join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `fmdata_export_${new Date().toISOString().slice(0,10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                UI.showToast('Data exported successfully','success');
            } catch(err) { UI.showToast('Export error: ' + UI.errorMessage(err), 'error'); }
        });
    },

    async loadAdminPagePermissions() {
        const roleSelect = document.getElementById('admin-perm-role');
        if (roleSelect && !roleSelect.dataset.bound) {
            roleSelect.dataset.bound = '1';
            roleSelect.addEventListener('change', () => this.loadAdminPagePermissions());
        }
        const role = roleSelect?.value || 'staff';
        try {
            const perms = (await DB.fetchPagePermissions(role))
                .filter(p => p.page_key !== 'bos_review' && this.pages[p.page_key])
                .sort((a, b) => Object.keys(this.pages).indexOf(a.page_key) - Object.keys(this.pages).indexOf(b.page_key));
            const container = document.getElementById('admin-page-permissions');
            if (!perms.length) {
                container.innerHTML = `<p style="font-size:13px;color:var(--text-muted)">No page settings found for this role. Please contact the system admin.</p>`;
                return;
            }
            container.innerHTML = perms.map(p => {
                const pageInfo = this.pages[p.page_key] || { label: p.page_key, icon: 'grid' };
                return `
                <div class="admin-row">
                    <div class="admin-row-info">
                        <div class="admin-row-name">${pageInfo.label}</div>
                    </div>
                    <label class="toggle-switch">
                        <input type="checkbox" class="toggle-input" data-perm-id="${p.id}" ${p.is_allowed ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                        <span class="toggle-label">${p.is_allowed ? 'Allowed' : 'Blocked'}</span>
                    </label>
                </div>`;
            }).join('');
            container.querySelectorAll('.toggle-input').forEach(cb => {
                cb.addEventListener('change', async (e) => {
                    const permId = e.target.dataset.permId;
                    const isAllowed = e.target.checked;
                    const label = e.target.closest('.toggle-switch').querySelector('.toggle-label');
                    label.textContent = isAllowed ? 'Allowed' : 'Blocked';
                    try {
                        await DB.updatePagePermission(permId, isAllowed);
                        this._pagePermissions = null;
                    } catch (err) {
                        UI.showToast('Error: ' + UI.errorMessage(err), 'error');
                        e.target.checked = !isAllowed;
                        label.textContent = !isAllowed ? 'Allowed' : 'Blocked';
                    }
                });
            });
        } catch (err) {
            document.getElementById('admin-page-permissions').innerHTML =
                `<p style="font-size:13px;color:var(--text-muted)">Could not load permissions: ${UI.escapeHtml(UI.errorMessage(err))}</p>`;
        }
    },

    async loadAdminChartVisibility() {
        try {
            const charts = await DB.fetchChartVisibility();
            const container = document.getElementById('admin-chart-visibility');
            container.innerHTML = charts.map(c => `
                <div class="admin-row">
                    <div class="admin-row-info">
                        <div class="admin-row-name">${c.chart_label}</div>
                    </div>
                    <label class="toggle-switch">
                        <input type="checkbox" class="toggle-input" data-chart-id="${c.id}" ${c.is_visible ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                        <span class="toggle-label">${c.is_visible ? 'Visible' : 'Hidden'}</span>
                    </label>
                </div>
            `).join('');
            container.querySelectorAll('.toggle-input').forEach(cb => {
                cb.addEventListener('change', async (e) => {
                    const chartId = e.target.dataset.chartId;
                    const isVisible = e.target.checked;
                    const label = e.target.closest('.toggle-switch').querySelector('.toggle-label');
                    label.textContent = isVisible ? 'Visible' : 'Hidden';
                    try {
                        await DB.updateChartVisibility(chartId, isVisible);
                    } catch (err) {
                        UI.showToast('Error: ' + UI.errorMessage(err), 'error');
                        e.target.checked = !isVisible;
                        label.textContent = !isVisible ? 'Visible' : 'Hidden';
                    }
                });
            });
        } catch (err) {
            document.getElementById('admin-chart-visibility').innerHTML =
                `<p style="font-size:13px;color:var(--text-muted)">Could not load chart settings: ${UI.escapeHtml(UI.errorMessage(err))}</p>`;
        }
    }
});
