Object.assign(App, {
    async renderReviewHistory(el) {
        const isSuperAdmin = Auth.isSuperAdmin();
        let filter = 'ALL';

        const esc = UI.escapeHtml;
        const fieldLabels = App.requestFieldLabels;
        const currencyKeys = ['total_requested', 'total_approved', 'total_offered'];
        const renderFields = (cr) => {
            if (cr.action === 'DELETE') return `<div class="bos-notes-box">Record deletion was ${cr.status.toLowerCase()}.</div>`;
            const fmtVal = (k, v) => Array.isArray(v) ? v.map(x => (x && typeof x === 'object') ? (x.name || '') : String(x)).filter(Boolean).join(', ') : (currencyKeys.includes(k) ? UI.formatCurrency(v) : v);
            const entries = Object.entries(cr.payload || {})
                .filter(([k, v]) => v !== null && v !== '' && !['id', 'created_at', 'updated_at', 'progress', 'collateral_id', 'type_facility_custom'].includes(k))
                .slice(0, 8);
            if (!entries.length) return '';
            return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 16px;font-size:12px;padding:8px 0">
                ${entries.map(([k, v]) => `<div><span style="color:var(--text-3);display:block;font-size:10px;text-transform:uppercase;letter-spacing:.03em">${esc(fieldLabels[k] || k.replace(/_/g, ' '))}</span><span>${esc(fmtVal(k, v))}</span></div>`).join('')}
            </div>`;
        };

        App.restoreChangeRequest = async (id) => {
            if (!Auth.isSuperAdmin()) { UI.showToast('Only HOD can restore', 'error'); return; }
            const confirmed = await UI.confirmDialog('Restore this decision? The applied change (if any) will be reversed and the request returns to Pending for re-review.', 'Restore Decision');
            if (!confirmed) return;
            try {
                await DB.restoreChangeRequest(id);
                UI.showToast('Decision restored — request is pending again', 'success');
                load();
            } catch (err) { UI.showToast('Error restoring: ' + UI.errorMessage(err), 'error'); }
        };

        const load = async () => {
            const all = await DB.fetchChangeRequests();
            const decided = all.filter(c => c.status === 'APPROVED' || c.status === 'REJECTED');
            const shown = filter === 'ALL' ? decided : decided.filter(c => c.status === filter);
            const approvedCount = decided.filter(c => c.status === 'APPROVED').length;
            const rejectedCount = decided.filter(c => c.status === 'REJECTED').length;

            el.innerHTML = `
            <div class="module-header-bar">
                <div class="module-title-wrap">
                    <h2>Review History</h2>
                    <p>Record of approved and rejected change requests, with the ability to restore a wrong decision</p>
                </div>
                <div class="summary-pills-bar">
                    <div class="pill-stat"><span class="pill-stat-label">Approved</span><span class="pill-stat-val" style="color:var(--green)">${approvedCount}</span></div>
                    <div class="pill-stat"><span class="pill-stat-label">Rejected</span><span class="pill-stat-val" style="color:var(--red)">${rejectedCount}</span></div>
                </div>
            </div>

            <div class="filter-bar" style="margin-bottom:20px">
                <select id="history-filter">
                    <option value="ALL" ${filter === 'ALL' ? 'selected' : ''}>All Decisions</option>
                    <option value="APPROVED" ${filter === 'APPROVED' ? 'selected' : ''}>Approved Only</option>
                    <option value="REJECTED" ${filter === 'REJECTED' ? 'selected' : ''}>Rejected Only</option>
                </select>
            </div>

            ${shown.length === 0 ? `
                <div class="empty-state">
                    <div class="empty-state-icon">${this.icons.activity}</div>
                    <h3>No decisions yet</h3>
                    <p>Approved and rejected requests will be listed here.</p>
                </div>
            ` : `
                <div class="bos-card-grid">
                    ${shown.map(cr => `
                        <div class="bos-card">
                            <div class="bos-card-header">
                                <div>
                                    <div class="bos-card-title">${esc(cr.summary || (cr.entity + ' ' + cr.action))}</div>
                                    <div class="bos-card-company">${cr.action} ${esc(cr.entity)} · by ${esc(cr.requested_by_email || 'unknown')}</div>
                                </div>
                                <span class="badge ${cr.status === 'APPROVED' ? 'done' : 'declined'}"><span class="badge-dot"></span>${cr.status}</span>
                            </div>

                            ${renderFields(cr)}

                            <div class="bos-notes-box" style="margin-top:6px">
                                Reviewed by <b>${esc(cr.reviewed_by_email || 'unknown')}</b> on ${UI.formatDate(cr.reviewed_at)}${cr.restored_at ? `<br>Restored on ${UI.formatDate(cr.restored_at)}` : ''}
                                ${cr.review_notes ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border)">
                                    <span style="display:block;font-size:10px;text-transform:uppercase;letter-spacing:.03em;color:var(--text-3);margin-bottom:2px">Review note</span>
                                    <span>${esc(cr.review_notes)}</span>
                                </div>` : ''}
                            </div>

                            <div class="bos-card-actions">
                                ${isSuperAdmin ? `<button class="btn-secondary btn-sm" onclick="App.restoreChangeRequest('${cr.id}')">Restore</button>` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}`;

            document.getElementById('history-filter')?.addEventListener('change', (e) => { filter = e.target.value; load(); });
        };

        load();
    }
});
