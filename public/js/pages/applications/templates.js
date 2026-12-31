Object.assign(App, {
    applicationsPageHtml({ bankNames, companies, collaterals, link }) {
        return `
            <p class="page-subtitle">Manage all financing applications</p>
            <div class="filter-bar">
                <input type="text" id="app-search" placeholder="Search company or bank..." />
                <select id="filter-status"><option value="">All Status</option>
                    <option>IN FORCE</option><option>DISCHARGED</option><option>DONE</option><option>IN PROGRESS</option><option>PENDING</option><option>ON HOLD</option><option>REVIEW BY HOD</option>
                    <option>PREPARATION DOC BY FINANCE</option><option>SUBMISSION DOC TO BANK</option>
                    <option>REVIEW BY BANK</option><option>DECLINED BY BANK</option><option>DECLINED BY COMPANY</option><option>CANCELLED BY BANK</option>
                </select>
                <select id="filter-bank"><option value="">All Banks</option>
                    ${bankNames.map(b => `<option>${b}</option>`).join('')}
                </select>
                <select id="filter-year"><option value="">All Years</option>
                    ${[2026,2025,2024,2023,2022].map(y => `<option>${y}</option>`).join('')}
                </select>
                <select id="filter-category"><option value="">All Categories</option>
                    <option>COMPANY</option><option>PROPERTY</option><option>ASSET</option>
                </select>
                <button class="btn-primary" id="btn-add-app">${this.icons.plus} Add Application</button>
                ${link.collateral ? `
                <span class="badge done" style="margin-left:8px;cursor:pointer" id="btn-clear-collateral-filter">
                    Collateral: ${link.collateral.name} &times;
                </span>` : ''}
                ${link.statuses ? `
                <span class="badge done" style="margin-left:8px;cursor:pointer" id="btn-clear-status-filter">
                    ${link.statusLabel} &times;
                </span>` : ''}
                ${link.facility ? `
                <span class="badge done" style="margin-left:8px;cursor:pointer" id="btn-clear-facility-filter">
                    Facility: ${link.facility} &times;
                </span>` : ''}
            </div>
            <div class="card">
                <div class="card-body" id="apps-table-container"></div>
            </div>
${this.applicationFormHtml({ bankNames, companies, collaterals })}`;
    },

    applicationFormHtml({ bankNames, companies, collaterals }) {
        return `
            <div class="modal-overlay" id="modal-app">
                <div class="modal">
                    <div class="modal-header">
                        <h2 id="modal-app-title">New Application</h2>
                        <button class="modal-close" onclick="UI.closeModal('modal-app')">&times;</button>
                    </div>
                    <form id="app-form" onsubmit="return false">
                        <div class="modal-body">
                            <div class="form-row">
                                <div class="form-group">
                                    <label>Category</label>
                                    <select name="category" required>
                                        <option value="COMPANY">Company</option>
                                        <option value="PROPERTY">Property</option>
                                        <option value="ASSET">Asset</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label>Company</label>
                                    <select name="company" required>
                                        <option value="">Select company</option>
                                        ${companies.map(c => `<option value="${c}">${c}</option>`).join('')}
                                    </select>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group"><label>Year</label><input type="number" name="year_application" placeholder="2026" /></div>
                                <div class="form-group"><label>Bank</label>
                                    <select name="bank"><option value="">Select bank</option>${bankNames.map(b => `<option>${b}</option>`).join('')}</select>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group"><label>Type of Facility</label>
                                    <select name="type_facility"><option value="">Select type</option>
                                        <option>TERM LOAN</option><option>OVERDRAFT</option><option>LETTER OF CREDIT</option>
                                        <option>TRADE FINANCING</option><option>OVERDRAFT + TRADE FINANCING</option>
                                        <option>OVERDRAFT + CAPITAL FINANCING</option>
                                        <option>OTHERS</option>
                                        <option>CAPITAL FINANCING</option><option>ASSET FINANCING</option><option>COLLABORATIVE FINANCING</option>
                                        <option>TARGETED RELIEF & RECOVERY</option>
                                    </select>
                                </div>
                                <div class="form-group"><label>Name of Facility</label><input name="name_facility" placeholder="Product name" /></div>
                            </div>
                            <div class="form-row" id="type-facility-custom-group" style="display:none">
                                <div class="form-group"><label>Specify Custom Type of Facility</label><input name="type_facility_custom" placeholder="e.g. SPECIAL LOAN" /></div>
                                <div></div>
                            </div>
                            <div class="form-row">
                                <div class="form-group"><label>Profit Rate</label><input name="profit_rate" placeholder="e.g. BFR + 1%" /></div>
                                <div class="form-group"><label>BFR (%)${UI.helpTip('Base Financing Rate: the bank\'s base rate. The profit rate is usually BFR plus a margin, e.g. BFR + 1%.')}</label><input name="bfr" placeholder="6.40" /></div>
                            </div>
                            <div class="form-row">
                                <div class="form-group"><label>Collateral${UI.helpTip('What is pledged to secure the financing, e.g. SJPP guarantee, fixed deposit or property.')}</label>
                                    <select name="collateral_id">
                                        <option value="">Select collateral</option>
                                        ${collaterals.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="form-group"><label>Tenure</label><input name="rate_tenure" placeholder="e.g. 7 YEARS" /></div>
                            </div>
                            <div class="form-group"><label>Status${UI.helpTip('Where the application is now. Hover over a status badge in the list to see what it means.')}</label>
                                <select name="status" required>
                                    <option>IN FORCE</option><option>DISCHARGED</option><option>IN PROGRESS</option><option>DONE</option><option>PENDING</option><option>ON HOLD</option>
                                    <option>REVIEW BY HOD</option>
                                    <option>PREPARATION DOC BY FINANCE</option><option>SUBMISSION DOC TO BANK</option>
                                    <option>REVIEW BY BANK</option><option>DECLINED BY BANK</option><option>DECLINED BY COMPANY</option><option>CANCELLED BY BANK</option>
                                </select>
                            </div>
                            <div class="form-group" id="discharge-note-group" style="display:none">
                                <label>Discharge Note</label>
                                <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-2);font-weight:500">
                                    <input type="checkbox" name="discharge_note" id="discharge-note-check" style="width:auto" /> Yes — discharge note issued
                                </label>
                                <div id="discharge-note-text-group" style="display:none;margin-top:10px">
                                    <label>Discharge Note Details</label>
                                    <input name="discharge_note_text" id="discharge-note-text" placeholder="Enter discharge note details" />
                                </div>
                            </div>
                            <div class="form-group" id="bank-cancel-letter-group" style="display:none">
                                <label>Cancellation Letter from Bank</label>
                                <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-2);font-weight:500">
                                    <input type="checkbox" id="bank-cancel-letter-check" style="width:auto" /> Yes — cancellation letter received from bank
                                </label>
                            </div>
                            <div class="form-group" id="bank-cancel-upload-group" style="display:none">
                                <label>Upload Cancellation Letter</label>
                                <input type="file" name="bank_cancellation_letter_file" accept=".pdf,application/pdf,image/*" />
                                <p class="form-hint">PDF or image, max 5MB.</p>
                                <div class="form-hint" id="bank-cancel-existing" style="display:none"></div>
                            </div>
                            <div class="form-group"><label for="app-details">Application Details</label><textarea id="app-details" name="app_details" rows="3" placeholder="Purpose of the application and relevant background"></textarea></div>
                            <div class="form-row">
                                <div class="form-group"><label>Property Detail</label><input name="property_detail" placeholder="Only for Property category" /></div>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="app-date-doc-sent">Date Doc Sent</label><input id="app-date-doc-sent" type="date" name="date_doc_sent" />
                                    <label for="app-doc-sent-note">Document sent note</label><textarea id="app-doc-sent-note" name="date_doc_sent_note" rows="3" placeholder="Which documents were sent, to whom, and what happens next?"></textarea>
                                </div>
                                <div class="form-group">
                                    <label for="app-date-followup">Last Follow-up Date</label><input id="app-date-followup" type="date" name="date_followup" />
                                    <label for="app-followup-note">Follow-up note</label><textarea id="app-followup-note" name="date_followup_note" rows="3" placeholder="What happened in the meeting or call? What is the next action?"></textarea>
                                </div>
                            </div>
                            <p class="date-history-help">Each saved note stays with its date in Date History. Staff changes require HOD approval. Changing a date clears its note for your next update.</p>
                            <div class="form-row">
                                <div class="form-group"><label>Total Requested (RM)</label><input type="number" name="total_requested" step="0.01" /></div>
                                <div class="form-group"><label>Total Approved (RM)</label><input type="number" name="total_approved" step="0.01" /></div>
                            </div>
                            <div class="form-row">
                                <div class="form-group"><label>Annual Review (Bank)</label><input name="annual_review" placeholder="e.g. June (Annual Review)" /></div>
                                <div class="form-group"><label>Fixed Deposit (FD)</label><input name="fixed_deposit" placeholder="e.g. RM 100,000" /></div>
                            </div>
                            <div class="form-group" id="hold-reason-group" style="display:none">
                                <label>Hold Reason</label>
                                <input name="hold_reason" placeholder="Why is this on hold?" />
                            </div>
                            <div class="form-group" id="decline-reason-group" style="display:none">
                                <label>Decline Reason</label>
                                <input name="decline_reason" placeholder="Why was this declined?" />
                            </div>
                            <div class="form-group" id="cancel-reason-group" style="display:none">
                                <label>Cancellation Reason (Bank)</label>
                                <input name="cancel_reason" placeholder="Why did the bank cancel this facility?" />
                            </div>
                            <div class="officers-section" id="officers-section">
                                <div class="officers-head" id="officers-toggle">
                                    <div class="officers-head-left">
                                        <svg class="officers-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                                        Officers
                                        <span class="officers-count" id="officers-count">0</span>
                                    </div>
                                    <button type="button" class="btn-secondary btn-xs" id="btn-add-officer">Add Officer</button>
                                </div>
                                <div class="officers-body">
                                    <div id="officers-list"></div>
                                    <p class="officers-empty" id="officers-empty">No officers added yet.</p>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn-secondary" onclick="UI.closeModal('modal-app')">Cancel</button>
                            <button type="submit" class="btn-primary" id="btn-save-app">Save Application</button>
                        </div>
                    </form>
                </div>
            </div>`;
    }
});
