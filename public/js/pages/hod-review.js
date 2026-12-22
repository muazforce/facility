Object.assign(App, {
    async renderBosReview(el) {
        App.approveChangeRequest = async (id) => {
            try {
                await DB.approveChangeRequest(id, document.getElementById(`review-note-${id}`)?.value.trim());
                UI.showToast('Change approved and applied', 'success');
                await loadBos();
            } catch (err) { UI.showToast('Error approving: ' + UI.errorMessage(err), 'error'); }
        };

        App.rejectChangeRequest = async (id) => {
            try {
                await DB.rejectChangeRequest(id, document.getElementById(`review-note-${id}`)?.value.trim());
                UI.showToast('Change rejected', 'success');
                await loadBos();
            } catch (err) { UI.showToast('Error rejecting: ' + UI.errorMessage(err), 'error'); }
        };

        const loadBos = async () => {
            const canReview = await Auth.canReviewChanges();
            const changes = await DB.fetchChangeRequests();
            const pendingChanges = changes.filter(cr => cr.status === 'PENDING' && this.isReviewableRequest(cr));

            const esc = UI.escapeHtml;
            const fieldLabels = App.requestFieldLabels;
            const actionClass = { CREATE: 'done', UPDATE: 'progress', DELETE: 'declined' };
            const currencyKeys = ['total_requested', 'total_approved', 'total_offered'];
            const missingOriginal = cr => cr.entity === 'application' && cr.action === 'UPDATE' && !cr.before_payload;
            const renderChangeFields = (cr) => {
                if (cr.action === 'DELETE') return `<div class="bos-notes-box">This ${esc((App.entityLabels[cr.entity] || cr.entity).toLowerCase())} record will be permanently deleted.</div>`;
                const fmtVal = (k, v) => {
                    if (v === null || v === undefined || v === '') return '(empty)';
                    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
                    if (Array.isArray(v)) return v.map(item => fmtVal(k, item)).join('; ') || '(empty)';
                    if (typeof v === 'object') return Object.entries(v).map(([key, value]) => `${key}: ${fmtVal(key, value)}`).join(', ');
                    return currencyKeys.includes(k) ? UI.formatCurrency(v) : v;
                };
                const entries = Object.entries(cr.payload || {})
                    .filter(([k]) => !['id', 'created_at', 'updated_at', 'type_facility_custom'].includes(k));
                if (!entries.length) return '';
                const sections = [
                    ['Application', ['company', 'category', 'status', 'app_details', 'progress']],
                    ['Bank & Facility', ['bank', 'bfr', 'type_facility', 'name_facility']],
                    ['Financial Details', ['total_requested', 'total_approved', 'total_offered', 'collateral', 'collateral_id', 'fixed_deposit', 'profit_rate', 'rate_tenure']],
                    ['Dates & Reviews', ['year_application', 'annual_review', 'date_doc_sent', 'date_doc_sent_note', 'date_followup', 'date_followup_note', 'date_updated']],
                    ['Additional Details', []]
                ];
                const assigned = new Set(sections.flatMap(([, keys]) => keys));
                return `<div class="review-change-fields">${sections.map(([title, keys]) => {
                    const fields = entries.filter(([key]) => keys.length ? keys.includes(key) : !assigned.has(key));
                    if (!fields.length) return '';
                    return `<div><div class="detail-section">${title}</div><div class="detail-grid">${fields.map(([k, v]) => `
                        <div class="review-change-field detail-group"><div class="detail-label">${esc(fieldLabels[k] || k.replace(/_/g, ' '))}</div>
                        ${cr.action === 'UPDATE' && (cr.before_payload || cr.entity === 'application') ? `<div class="detail-value"><span>Original:</span> ${cr.before_payload ? esc(fmtVal(k, cr.before_payload[k])) : 'Not recorded; reject and resubmit this edit'}</div>` : ''}
                        <div class="detail-value">${cr.action === 'UPDATE' ? '<span>Proposed:</span> ' : ''}${esc(fmtVal(k, v))}</div></div>`).join('')}</div></div>`;
                }).join('')}</div>`;
            };

            el.innerHTML = `
            <div class="module-header-bar">
                <div class="module-title-wrap">
                    <h2>HOD Review</h2>
                    <p>Requests from staff awaiting approval: applications, companies, banks and collateral. Nothing changes until a request is approved.</p>
                </div>
                <div class="summary-pills-bar">
                    <div class="pill-stat">
                        <span class="pill-stat-label">Pending Requests</span>
                        <span class="pill-stat-val" style="color:var(--amber)">${pendingChanges.length}</span>
                    </div>
                    <button class="btn-secondary" id="btn-review-history">${this.icons.activity} Review History</button>
                </div>
            </div>

            <div class="card" style="margin-bottom:24px">
                <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
                    <div class="card-header-title">Pending Requests</div>
                    ${pendingChanges.length ? `<span class="badge hold"><span class="badge-dot"></span>${pendingChanges.length} awaiting approval</span>` : ''}
                </div>
                <div class="card-body">
                    ${pendingChanges.length === 0 ? `
                        <p style="color:var(--text-3);font-size:13px;margin:0">No pending requests. New requests from staff will appear here after submission.</p>
                    ` : `
                        <div class="bos-card-grid">
                            ${pendingChanges.map(cr => `
                                <div class="bos-card">
                                    <div class="bos-card-header">
                                        <div>
                                            <div class="bos-card-title">${esc(cr.summary || (cr.entity + ' ' + cr.action))}</div>
                                            <div class="bos-card-company">${esc(cr.requested_by_email || 'unknown')} · ${UI.formatDate(cr.created_at)}</div>
                                        </div>
                                        <span class="badge ${actionClass[cr.action] || 'pending'}"><span class="badge-dot"></span>${cr.action} ${esc(cr.entity)}</span>
                                    </div>
                                    <div class="review-card-summary">${esc((cr.entity === 'application' ? [
                                        cr.payload?.company ?? cr.before_payload?.company,
                                        cr.payload?.name_facility ?? cr.before_payload?.name_facility,
                                        cr.payload?.bank ?? cr.before_payload?.bank
                                    ] : [cr.payload?.name ?? cr.before_payload?.name]).filter(Boolean).join(' · '))}</div>
                                    ${missingOriginal(cr) ? `<div class="bos-notes-box">Original data was not recorded for this old request, so it cannot be approved. Reject it and ask ${esc(cr.requested_by_email || 'the staff member')} to submit the edit again.</div>` : ''}
                                    <div class="bos-card-actions">
                                        <button type="button" class="btn-secondary btn-sm" data-review-view aria-haspopup="dialog" aria-controls="review-details-${esc(cr.id)}">View</button>
                                        ${canReview && cr.requested_by !== Auth.getUser()?.id ? `
                                            ${missingOriginal(cr) ? '' : `<button class="btn-primary btn-sm" onclick="App.approveChangeRequest('${cr.id}')">Approve</button>`}
                                            <button class="btn-danger btn-sm" onclick="App.rejectChangeRequest('${cr.id}')">Reject</button>
                                        ` : `<span style="font-size:12px;color:var(--text-3)">Awaiting HOD approval</span>`}
                                    </div>
                                    <dialog id="review-details-${esc(cr.id)}" class="modal review-detail-modal" aria-labelledby="review-title-${esc(cr.id)}">
                                        <div class="modal-header"><h2 id="review-title-${esc(cr.id)}">${esc(App.requestTitle(cr))}</h2><button type="button" class="modal-close" data-review-close aria-label="Close application details">&times;</button></div>
                                        <div class="modal-body">
                                        ${renderChangeFields(cr)}
                                        ${cr.record_id && cr.entity === 'application' && cr.action !== 'DELETE' ? `<button type="button" class="btn-secondary btn-sm" data-view-date-history data-application-id="${esc(cr.record_id)}">View History</button>` : ''}
                                        ${canReview && cr.requested_by !== Auth.getUser()?.id ? `<div class="form-group"><label for="review-note-${esc(cr.id)}">Review note (optional)</label><textarea id="review-note-${esc(cr.id)}" rows="2" placeholder="Reason or context for this decision"></textarea></div>` : ''}
                                        </div>
                                        <div class="modal-footer"><button type="button" class="btn-secondary" data-review-close>Close</button></div>
                                    </dialog>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
            </div>

            `;

            document.getElementById('btn-review-history')?.addEventListener('click', () => { window.location.hash = 'review_history'; });
            el.querySelectorAll('[data-review-view]').forEach(button => {
                button.addEventListener('click', () => {
                    const details = document.getElementById(button.getAttribute('aria-controls'));
                    details.showModal();
                });
            });
            el.querySelectorAll('.review-detail-modal').forEach(dialog => {
                const historyButton = dialog.querySelector('[data-view-date-history]');
                if (historyButton) historyButton.onclick = () => UI.openApplicationDateHistory(historyButton.dataset.applicationId, dialog.querySelector('h2').textContent);
                dialog.querySelectorAll('[data-review-close]').forEach(button => {
                    button.onclick = () => dialog.close();
                });
                dialog.addEventListener('click', event => {
                    const bounds = dialog.getBoundingClientRect();
                    if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
                });
            });
        };

        await loadBos();
    }
});
