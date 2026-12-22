Object.assign(App, {
    async renderUsers(el) {
        if (!Auth.isSuperAdmin()) {
            this.renderUnfinishedPage(el, 'users');
            return;
        }

        el.innerHTML = `
            <div class="module-header-bar">
                <div class="module-title-wrap">
                    <h2>User Management</h2>
                    <p>Manage user accounts and assign access roles</p>
                </div>
            </div>

            <div class="card" style="margin-bottom:16px">
                <div class="card-header">
                    <div class="card-header-title">Add User</div>
                    <span style="font-size:11px;color:var(--text-muted)">Create a new account</span>
                </div>
                <div class="card-body">
                    <form id="add-user-form" autocomplete="off">
                        <div class="grid-2">
                            <div class="form-group">
                                <label for="new-user-email">Email</label>
                                <input type="email" id="new-user-email" placeholder="name@company.com" required>
                            </div>
                            <div class="form-group">
                                <label for="new-user-password">Temporary password</label>
                                <input type="password" id="new-user-password" placeholder="At least 6 characters" minlength="6" required>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="new-user-role">Role</label>
                            <select id="new-user-role">
                                <option value="staff">Staff</option>
                                <option value="hod">HOD</option>
                                <option value="super_admin">Super Admin</option>
                            </select>
                            <p class="form-hint">HOD can approve or reject changes from staff. To let one staff member approve without changing their role, tick "Can approve (HOD)" in the list below.</p>
                        </div>
                        <button class="btn-primary" type="submit" id="btn-add-user">${this.icons.plus} Add User</button>
                    </form>
                </div>
            </div>

            <div class="card" style="margin-bottom:16px">
                <div class="card-header">
                    <div class="card-header-title">User Accounts</div>
                    <span style="font-size:11px;color:var(--text-muted)">Super Admin only</span>
                </div>
                <div class="card-body" id="admin-user-list">
                    <div class="skeleton" style="height:44px;border-radius:8px;margin-bottom:8px"></div>
                    <div class="skeleton" style="height:44px;border-radius:8px"></div>
                </div>
            </div>`;

        document.getElementById('add-user-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('new-user-email').value.trim();
            const password = document.getElementById('new-user-password').value;
            const role = document.getElementById('new-user-role').value;
            const btn = document.getElementById('btn-add-user');
            btn.disabled = true;
            btn.textContent = 'Adding...';
            try {
                const result = await DB.createUser(email, password, role);
                UI.showToast(result.needsConfirmation
                    ? `User ${email} created. Confirmation email sent.`
                    : `User ${email} created as ${Auth.roleLabel(role)}`, 'success');
                e.target.reset();
                await this.loadAdminUsers();
            } catch (err) {
                UI.showToast('Error adding user: ' + UI.errorMessage(err), 'error');
            }
            btn.disabled = false;
            btn.innerHTML = `${this.icons.plus} Add User`;
        });

        await this.loadAdminUsers();
    },

    async loadAdminUsers() {
        try {
            const profiles = await DB.fetchProfiles();
            const container = document.getElementById('admin-user-list');
            const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
            const isSelf = p => p.id === Auth.getUser()?.id;
            container.innerHTML = profiles.map(p => `
                <div class="admin-row" data-user-row="${esc(p.id)}">
                    <div class="admin-row-info">
                        <div class="admin-row-name">${esc(p.email || 'Unknown')}</div>
                        <div class="admin-row-detail">${esc(Auth.roleLabel(p.role, p.can_review))} · ID: ${esc(p.id.slice(0,8))}...</div>
                    </div>
                    <label class="admin-review-check" title="Staff with this tick can approve or reject other staff members' changes"
                        style="${p.role === 'staff' ? '' : 'visibility:hidden'}">
                        <input type="checkbox" class="admin-review-input" data-user-id="${esc(p.id)}" ${p.can_review ? 'checked' : ''} ${isSelf(p) ? 'disabled' : ''}>
                        Can approve (HOD)
                    </label>
                    <select class="admin-role-select" data-user-id="${esc(p.id)}" aria-label="Role for ${esc(p.email || 'user')}" ${isSelf(p) ? 'disabled' : ''}>
                        <option value="staff" ${p.role === 'staff' ? 'selected' : ''}>Staff</option>
                        <option value="hod" ${p.role === 'hod' ? 'selected' : ''}>HOD</option>
                        <option value="super_admin" ${p.role === 'super_admin' ? 'selected' : ''}>Super Admin</option>
                    </select>
                </div>
            `).join('');
            container.querySelectorAll('.admin-role-select:not([disabled])').forEach(sel => {
                sel.addEventListener('change', async (e) => {
                    const userId = e.target.dataset.userId;
                    const role = e.target.value;
                    try {
                        await DB.updateProfileRole(userId, role);
                        UI.showToast('User role updated to ' + Auth.roleLabel(role), 'success');
                        await this.loadAdminUsers();
                    } catch (err) {
                        UI.showToast('Error: ' + UI.errorMessage(err), 'error');
                        await this.loadAdminUsers();
                    }
                });
            });
            container.querySelectorAll('.admin-review-input:not([disabled])').forEach(cb => {
                cb.addEventListener('change', async (e) => {
                    const userId = e.target.dataset.userId;
                    const canReview = e.target.checked;
                    try {
                        await DB.updateProfileReviewer(userId, canReview);
                        UI.showToast(canReview ? 'This staff member can now approve changes' : 'Approval rights removed', 'success');
                        await this.loadAdminUsers();
                    } catch (err) {
                        UI.showToast('Error: ' + UI.errorMessage(err), 'error');
                        e.target.checked = !canReview;
                    }
                });
            });
        } catch (err) {
            document.getElementById('admin-user-list').innerHTML =
                `<p style="font-size:13px;color:var(--text-muted)">Could not load users: ${UI.escapeHtml(UI.errorMessage(err))}</p>`;
        }
    }
});
