Object.assign(App, {
    openApplicationDetail(row, { onChange }) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay open';
        overlay.innerHTML = `
            <div class="modal" style="max-width:700px">
                <div class="modal-header">
                    <h2>${row.company || 'Application'} — ${row.type_facility || 'Facility'}</h2>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="detail-grid">
                        <div class="detail-group">
                            <div class="detail-label">Status</div>
                            <div>${UI.statusBadge(row.status)} ${UI.progressHtml(row.progress, row.status)}</div>
                        </div>
                        <div class="detail-group">
                            <div class="detail-label">Application Details</div>
                            <div class="detail-value" style="white-space:pre-wrap">${UI.escapeHtml(UI.applicationDetails(row) || '-')}</div>
                        </div>
                    </div>
                    <div class="detail-section">Bank & Facility</div>
                    <div class="detail-grid">
                        <div class="detail-group"><div class="detail-label">Bank</div><div class="detail-value">${row.bank || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">BFR${UI.helpTip('Base Financing Rate: the bank\'s base rate. The profit rate is usually BFR plus a margin, e.g. BFR + 1%.')}</div><div class="detail-value">${row.bfr || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">Type of Facility</div><div class="detail-value">${row.type_facility || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">Name of Facility</div><div class="detail-value">${row.name_facility || '-'}</div></div>
                    </div>
                    <div class="detail-section">Financial Details</div>
                    <div class="detail-grid">
                        <div class="detail-group"><div class="detail-label">Total Requested</div><div class="detail-value">${UI.formatCurrency(row.total_requested)}</div></div>
                        <div class="detail-group"><div class="detail-label">Total Approved</div><div class="detail-value">${UI.formatCurrency(row.total_approved)}</div></div>
                        <div class="detail-group"><div class="detail-label">Collateral${UI.helpTip('What is pledged to secure the financing, e.g. SJPP guarantee, fixed deposit or property.')}</div><div class="detail-value">${row.collateral || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">Fixed Deposit (FD)</div><div class="detail-value">${row.fixed_deposit || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">Profit Rate</div><div class="detail-value">${row.profit_rate || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">Tenure</div><div class="detail-value">${row.rate_tenure || '-'}</div></div>
                    </div>
                    <div class="detail-section">Dates & Reviews</div>
                    <div class="detail-grid">
                        <div class="detail-group"><div class="detail-label">Year</div><div class="detail-value">${row.year_application || '-'}</div></div>
                        <div class="detail-group"><div class="detail-label">Annual Review (Bank)</div><div class="detail-value">${row.annual_review || (row.date_updated ? new Date(row.date_updated).toLocaleDateString('en-GB', { month: 'long' }) + ' (Annual Review)' : '-')}</div></div>
                        <div class="detail-group"><div class="detail-label">Last Updated</div><div class="detail-value">${row.date_updated ? UI.formatDate(row.date_updated) : '-'}</div></div>
                    </div>
                    <div class="detail-section date-track-section"><span>Follow-up & Documents</span><button type="button" class="btn-secondary btn-sm" data-view-date-history>View History</button></div>
                    <div class="date-track-grid">
                        ${[['date_followup', 'Last Follow-up', row.date_followup, row.date_followup_note],
                           ['date_doc_sent', 'Doc Sent', row.date_doc_sent, row.date_doc_sent_note]].map(([field, label, value, note]) => `
                        <div class="date-track-card date-track-card--${field === 'date_doc_sent' ? 'docsent' : 'followup'}">
                            <div class="date-track-value"><span class="date-track-label">${label}</span>${value ? UI.formatDate(value) : 'Not set'}${value ? `<span class="date-track-ago">${UI.relativeDay(value)}</span>` : ''}</div>
                            ${note ? `<p class="date-latest-note" title="${UI.escapeHtml(note)}">${UI.escapeHtml(note)}</p>` : ''}
                        </div>`).join('')}
                    </div>
                    ${row.category === 'PROPERTY' ? `
                    <div class="detail-section">Property</div>
                    <div class="detail-grid">
                        <div class="detail-group"><div class="detail-label">Property Detail</div><div class="detail-value">${row.property_detail || '-'}</div></div>
                    </div>` : ''}
                    ${(() => {
                        const isDeclined = row.status === 'DECLINED' || row.status === 'DECLINED BY BANK' || row.status === 'DECLINED BY COMPANY';
                        const holdStatuses = ['ON HOLD','PENDING','PREPARATION DOC BY FINANCE','SUBMISSION DOC TO BANK'];
                        const isHold = holdStatuses.includes(row.status);
                        if (isDeclined && row.decline_reason) return `
                        <div class="detail-section" style="color:var(--red)">Decline Info</div>
                        <div class="detail-grid">
                            <div class="detail-group"><div class="detail-label">Decline Reason</div><div class="detail-value" style="color:var(--red)">${row.decline_reason}</div></div>
                        </div>`;
                        if (isHold && row.hold_reason) return `
                        <div class="detail-section" style="color:var(--amber)">Reason</div>
                        <div class="detail-grid">
                            <div class="detail-group"><div class="detail-label">${row.status}</div><div class="detail-value" style="color:var(--amber)">${row.hold_reason}</div></div>
                        </div>`;
                        if (row.status === 'CANCELLED BY BANK' && row.cancel_reason) return `
                        <div class="detail-section" style="color:var(--red)">Cancellation Info</div>
                        <div class="detail-grid">
                            <div class="detail-group"><div class="detail-label">Cancelled by Bank — Reason</div><div class="detail-value" style="color:var(--red)">${row.cancel_reason}</div></div>
                        </div>`;
                        if ((row.status === 'DISCHARGED' || row.status === 'SETTLED') && (row.discharge_note === true || row.discharge_note === 'true')) return `
                        <div class="detail-section">Discharge Info</div>
                        <div class="detail-grid">
                            <div class="detail-group"><div class="detail-label">Discharge Note</div><div class="detail-value">Issued</div></div>
                            ${row.discharge_note_text ? `<div class="detail-group"><div class="detail-label">Discharge Note Details</div><div class="detail-value">${UI.escapeHtml(row.discharge_note_text)}</div></div>` : ''}
                        </div>`;
                        return '';
                    })()}
                    ${row.status === 'DECLINED BY COMPANY' ? `
                    <div class="detail-section" style="color:var(--red)">Cancellation Letter from Bank</div>
                    <div class="detail-grid">
                        <div class="detail-group">
                            <div class="detail-label">Letter Received</div>
                            <div class="detail-value">${(row.bank_cancellation_letter === true || row.bank_cancellation_letter === 'true') ? 'Yes' : 'No'}</div>
                        </div>
                        ${(row.bank_cancellation_letter === true || row.bank_cancellation_letter === 'true') && row.bank_cancellation_letter_path ? `
                        <div class="detail-group">
                            <div class="detail-label">Uploaded Letter</div>
                            <div class="detail-value">
                                <button type="button" class="btn-secondary btn-xs" data-view-bank-letter="${encodeURIComponent(row.bank_cancellation_letter_path)}">View letter</button>
                                <span style="margin-left:6px;font-size:11px;color:var(--text-3)">${UI.escapeHtml(row.bank_cancellation_letter_name || '')}</span>
                            </div>
                        </div>` : ''}
                    </div>` : ''}
                    ${(() => {
                        let officers = row.officers;
                        if (typeof officers === 'string' && officers) { try { officers = JSON.parse(officers); } catch (_) { officers = []; } }
                        if (!Array.isArray(officers) || officers.length === 0) return '';
                        return `
                        <div class="detail-section">Officers</div>
                        <div class="detail-grid">
                            ${officers.map(o => `
                            <div class="detail-group">
                                <div class="detail-label">${o.name || '-'}${o.office ? ' · ' + o.office : ''}</div>
                                <div class="detail-value">${o.position || '-'}${o.contact ? ' · ' + o.contact : ''}</div>
                            </div>`).join('')}
                        </div>`;
                    })()}
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">Close</button>
            </div>
        </div>`;
        document.body.appendChild(overlay);
        const historyTitle = [row.company, row.name_facility || row.type_facility, row.bank].filter(Boolean).join(' · ');
        const historyOptions = { onChange: async () => {
            const fresh = await DB.getApplication(row.id);
            if (!overlay.isConnected) return;
            overlay.remove();
            this.openApplicationDetail(fresh, { onChange });
            onChange().catch(() => {});
        } };
        overlay.querySelector('[data-view-date-history]').onclick = () => UI.openApplicationDateHistory(row.id, historyTitle, '', historyOptions);
        overlay.querySelectorAll('[data-view-bank-letter]').forEach(btn => {
            btn.addEventListener('click', () => this.openCancellationLetter(decodeURIComponent(btn.dataset.viewBankLetter)));
        });
    },

    async openCancellationLetter(path) {
        if (!path) return;
        try {
            const url = await DB.getCancellationLetterUrl(path);
            window.open(url, '_blank', 'noopener');
        } catch (err) {
            UI.showToast('Error opening letter: ' + UI.errorMessage(err), 'error');
        }
    }
});
