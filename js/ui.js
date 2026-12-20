const UI = {
    showToast(message, type = 'info', duration = 3000) {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = { success: '✓', error: '✕', info: 'ℹ' };
        toast.innerHTML = `<span style="font-weight:700;font-size:16px">${icons[type] || 'ℹ'}</span> ${message}`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },

    applicationDetails(application) {
        return [...new Set([application.app_details, application.notes].filter(Boolean))].join('\n\n');
    },

    // Whole days between two 'YYYY-MM-DD' dates (b - a).
    daysBetween(a, b) {
        const toUtc = value => { const [y, m, d] = String(value).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
        return Math.round((toUtc(b) - toUtc(a)) / 86400000);
    },

    todaySgt() {
        return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' });
    },

    // "Today", "Yesterday", "5 days ago", "in 3 days"
    relativeDay(value) {
        if (!value) return '';
        const diff = this.daysBetween(value, this.todaySgt());
        if (diff === 0) return 'Today';
        if (diff === 1) return 'Yesterday';
        if (diff === -1) return 'Tomorrow';
        return diff > 0 ? `${diff} days ago` : `in ${-diff} days`;
    },

    dateHistoryLabel(field) {
        return field === 'date_doc_sent' ? 'Doc Sent' : 'Follow-up';
    },

    async renderApplicationDateHistory(container, applicationId, initialField = '', options = {}) {
        container.innerHTML = '<p role="status" class="date-history-loading">Loading history…</p>';
        try {
            const history = await DB.fetchApplicationDateHistory(applicationId);
            if (!container.isConnected) return;
            const esc = value => this.escapeHtml(value);
            const date = value => value ? esc(this.formatDate(value)) : 'Not set';
            const count = field => history.filter(event => !field || event.field_name === field).length;
            const tabs = [['', 'All'], ['date_followup', 'Follow-up'], ['date_doc_sent', 'Doc Sent']];
            const state = { field: tabs.some(([value]) => value === initialField) ? initialField : '', search: '' };
            const canEdit = !!options.canEdit;
            const icons = {
                edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
                del: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>'
            };

            container.innerHTML = `<div class="date-history-toolbar">
                    <div class="date-history-tabs" role="group" aria-label="Record type">
                        ${tabs.map(([value, label]) => `<button type="button" class="date-history-tab" data-field="${value}" aria-pressed="false">${label} <span class="date-history-tab-count">${count(value)}</span></button>`).join('')}
                    </div>
                    <input type="search" class="date-history-search" placeholder="Search notes or user…" aria-label="Search notes">
                </div>
                <p class="date-history-help" data-history-count role="status"></p>
                <div data-history-list></div>
                <p class="date-history-help date-history-footnote">Newest first. Updates still awaiting HOD approval are not shown.${canEdit ? ' Editing or deleting the newest record also updates the application\'s current date.' : ''}</p>`;

            const describe = event => {
                if (event.source === 'baseline') return { kind: 'baseline', text: 'Existing date when tracking started' };
                if (!event.new_date) return { kind: 'cleared', text: event.previous_date ? `Cleared (was ${date(event.previous_date)})` : 'Cleared' };
                if (!event.previous_date) return { kind: 'set', text: 'First entry' };
                const diff = this.daysBetween(event.previous_date, event.new_date);
                if (diff === 0) return { kind: 'note', text: 'Note updated' };
                const gap = diff > 0 ? `+${diff}d` : `${diff}d`;
                return { kind: 'changed', text: `from ${date(event.previous_date)} <span class="date-history-gap">${gap}</span>` };
            };

            const renderEvent = event => {
                const recorded = new Date(event.recorded_at).toLocaleString('en-GB', { timeZone: 'Asia/Singapore', dateStyle: 'medium', timeStyle: 'short' });
                const info = describe(event);
                const type = event.field_name === 'date_doc_sent' ? 'docsent' : 'followup';
                const note = event.note ? event.note.trim() : '';
                const longNote = note.length > 200 || note.split('\n').length > 3;
                const edited = event.edited_at ? ` · <span title="${esc(new Date(event.edited_at).toLocaleString('en-GB', { timeZone: 'Asia/Singapore', dateStyle: 'medium', timeStyle: 'short' }))} SGT${event.edited_by_email ? ' by ' + esc(event.edited_by_email) : ''}">edited</span>` : '';
                return `<li class="date-history-item date-history-item--${type}" data-history-id="${esc(event.id)}">
                    <span class="date-history-dot" aria-hidden="true"></span>
                    <div class="date-history-card">
                        <div class="date-history-card-head">
                            <span class="date-history-type date-history-type--${type}">${this.dateHistoryLabel(event.field_name)}</span>
                            <span class="date-history-date">${date(event.new_date)}</span>
                            <span class="date-history-change date-history-change--${info.kind}">${info.text}</span>
                            ${canEdit ? `<span class="date-history-actions">
                                <button type="button" class="date-history-icon-btn" data-history-edit aria-label="Edit record" title="Edit">${icons.edit}</button>
                                <button type="button" class="date-history-icon-btn date-history-icon-btn--danger" data-history-delete aria-label="Delete record" title="Delete">${icons.del}</button>
                            </span>` : ''}
                        </div>
                        ${note ? `<div class="date-history-note${longNote ? ' is-clamped' : ''}">${esc(note)}</div>${longNote ? '<button type="button" class="date-history-more" aria-expanded="false">Show more</button>' : ''}` : ''}
                        <div class="date-history-meta">${esc(recorded)}${event.recorded_by_email ? ` · ${esc(event.recorded_by_email)}` : ''}${edited}</div>
                        <div class="date-history-slot"></div>
                    </div>
                </li>`;
            };

            const reload = async () => {
                if (typeof options.onChange === 'function') { try { await options.onChange(); } catch (_) { /* view refresh is best-effort */ } }
                await this.renderApplicationDateHistory(container, applicationId, state.field, options);
            };

            const openEditor = (item, event) => {
                const card = item.querySelector('.date-history-card');
                card.classList.add('is-editing');
                const slot = item.querySelector('.date-history-slot');
                slot.innerHTML = `<form class="date-history-form">
                        <label>Date<input type="date" name="date" aria-label="Date" value="${esc(event.new_date || '')}"></label>
                        <label>Note<textarea name="note" aria-label="Note" rows="3" placeholder="Optional note">${esc(event.note || '')}</textarea></label>
                        <p class="date-history-form-error" role="alert" hidden></p>
                        <div class="date-history-form-actions"><button type="button" class="btn-secondary btn-sm" data-cancel>Cancel</button><button type="submit" class="btn-primary btn-sm">Save</button></div>
                    </form>`;
                const form = slot.querySelector('form');
                form.querySelector('input').focus();
                form.querySelector('[data-cancel]').onclick = () => { card.classList.remove('is-editing'); slot.innerHTML = ''; };
                form.onsubmit = async submitEvent => {
                    submitEvent.preventDefault();
                    const save = form.querySelector('[type="submit"]');
                    save.disabled = true; save.textContent = 'Saving…';
                    try {
                        await DB.editApplicationDateHistory(event.id, form.elements.date.value, form.elements.note.value.trim());
                        this.showToast('History record updated', 'success');
                        await reload();
                    } catch (error) {
                        const message = form.querySelector('.date-history-form-error');
                        message.hidden = false; message.textContent = error.message || 'Could not save this record.';
                        save.disabled = false; save.textContent = 'Save';
                    }
                };
            };

            const openDelete = (item, event) => {
                const card = item.querySelector('.date-history-card');
                card.classList.add('is-editing');
                const slot = item.querySelector('.date-history-slot');
                slot.innerHTML = `<div class="date-history-confirm" role="alert">
                        <span>Delete this ${this.dateHistoryLabel(event.field_name).toLowerCase()} record? It will be hidden from history but kept in the audit trail.</span>
                        <div class="date-history-form-actions"><button type="button" class="btn-secondary btn-sm" data-cancel>Cancel</button><button type="button" class="btn-danger btn-sm" data-confirm>Delete</button></div>
                    </div>`;
                slot.querySelector('[data-cancel]').onclick = () => { card.classList.remove('is-editing'); slot.innerHTML = ''; };
                const confirm = slot.querySelector('[data-confirm]');
                confirm.focus();
                confirm.onclick = async () => {
                    confirm.disabled = true; confirm.textContent = 'Deleting…';
                    try {
                        await DB.deleteApplicationDateHistory(event.id);
                        this.showToast('History record deleted', 'success');
                        await reload();
                    } catch (error) {
                        this.showToast(error.message || 'Could not delete this record.', 'error');
                        confirm.disabled = false; confirm.textContent = 'Delete';
                    }
                };
            };

            const list = container.querySelector('[data-history-list]');
            const render = () => {
                container.querySelectorAll('.date-history-tab').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.field === state.field)));
                const term = state.search.trim().toLowerCase();
                const events = history.filter(event => (!state.field || event.field_name === state.field)
                    && (!term || [event.note, event.recorded_by_email].some(text => text && text.toLowerCase().includes(term))));
                container.querySelector('[data-history-count]').textContent = `${events.length} ${events.length === 1 ? 'record' : 'records'}`;
                list.innerHTML = events.length
                    ? `<ol class="date-history-timeline">${events.map(renderEvent).join('')}</ol>`
                    : `<div class="date-history-empty">${history.length ? 'No records match this filter.' : 'No recorded date changes.'}</div>`;
                list.querySelectorAll('.date-history-more').forEach(button => {
                    button.onclick = () => {
                        const expanded = button.previousElementSibling.classList.toggle('is-clamped') === false;
                        button.setAttribute('aria-expanded', String(expanded));
                        button.textContent = expanded ? 'Show less' : 'Show more';
                    };
                });
                list.querySelectorAll('.date-history-item').forEach(item => {
                    const event = events.find(candidate => String(candidate.id) === item.dataset.historyId);
                    const editButton = item.querySelector('[data-history-edit]');
                    const deleteButton = item.querySelector('[data-history-delete]');
                    if (editButton) editButton.onclick = () => openEditor(item, event);
                    if (deleteButton) deleteButton.onclick = () => openDelete(item, event);
                });
            };
            container.querySelectorAll('.date-history-tab').forEach(tab => { tab.onclick = () => { state.field = tab.dataset.field; render(); }; });
            container.querySelector('.date-history-search').oninput = event => { state.search = event.target.value; render(); };
            render();
        } catch (error) {
            if (!container.isConnected) return;
            container.innerHTML = '<p role="alert">Date history is unavailable. Please check that date history has been enabled for this database.</p><button type="button" class="btn-secondary btn-sm">Retry</button>';
            container.querySelector('button').onclick = () => this.renderApplicationDateHistory(container, applicationId, initialField, options);
        }
    },

    openApplicationDateHistory(applicationId, title, initialField = '', options = {}) {
        const opener = document.activeElement;
        const dialog = document.createElement('dialog');
        dialog.className = 'modal review-detail-modal date-history-dialog';
        dialog.setAttribute('aria-label', 'Date History');
        dialog.innerHTML = `<div class="modal-header"><div class="date-history-heading"><h2>Follow-up & Doc Sent History</h2><p class="date-history-context">${this.escapeHtml(title || 'Application')}</p></div><button type="button" class="modal-close" aria-label="Close date history">&times;</button></div>
            <div class="modal-body"><div data-history-content></div></div>
            <div class="modal-footer"><button type="button" class="btn-secondary">Close</button></div>`;
        dialog.querySelectorAll('.modal-header > button, .modal-footer button').forEach(button => { button.onclick = () => dialog.close(); });
        dialog.addEventListener('close', () => { dialog.remove(); if (opener?.isConnected) opener.focus(); });
        dialog.addEventListener('click', event => {
            const bounds = dialog.getBoundingClientRect();
            if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
        });
        document.body.appendChild(dialog);
        dialog.showModal();
        const canEdit = options.canEdit ?? (typeof Auth !== 'undefined' && typeof Auth.isSuperAdmin === 'function' && Auth.isSuperAdmin());
        this.renderApplicationDateHistory(dialog.querySelector('[data-history-content]'), applicationId, initialField, { ...options, canEdit });
    },

    openModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('open');
    },

    closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('open');
    },

    closeAllModals() {
        document.querySelectorAll('.modal-overlay').forEach(el => el.classList.remove('open'));
    },

    confirmDialog(message, title = 'Confirm') {
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.className = 'modal-overlay open';
            overlay.innerHTML = `
                <div class="modal" style="max-width:400px">
                    <div class="modal-header"><h2>${title}</h2></div>
                    <div class="modal-body"><p style="font-size:14px;color:var(--text-2)">${message}</p></div>
                    <div class="modal-footer">
                        <button class="btn-secondary" id="confirm-no">Cancel</button>
                        <button class="btn-primary" id="confirm-yes">${title}</button>
                    </div>
                </div>`;
            document.body.appendChild(overlay);
            overlay.querySelector('#confirm-yes').onclick = () => { overlay.remove(); resolve(true); };
            overlay.querySelector('#confirm-no').onclick = () => { overlay.remove(); resolve(false); };
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) { overlay.remove(); resolve(false); }
            });
        });
    },

    escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    },

    formatCurrency(n) {
        if (!n || isNaN(n)) return 'RM 0';
        return 'RM ' + Number(n).toLocaleString('en-MY', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    },

    formatDate(d) {
        if (!d) return '-';
        const date = new Date(d);
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    },

    statusBadge(status) {
        const map = {
            'IN FORCE': 'in-force',
            'DONE': 'done',
            'DISCHARGED': 'settled',
            'SETTLED': 'settled',
            'IN PROGRESS': 'progress',
            'ON HOLD': 'hold',
            'PENDING': 'pending',
            'REVIEW BY HOD': 'hold',
            'REVIEW BY BOS': 'hold',
            'PREPARATION DOC BY FINANCE': 'progress',
            'SUBMISSION DOC TO BANK': 'progress',
            'REVIEW BY BANK': 'progress',
            'DECLINED': 'declined',
            'DECLINED BY BANK': 'declined',
            'DECLINED BY COMPANY': 'declined',
            'CANCELLED BY BANK': 'declined'
        };
        const cls = map[status] || 'pending';
        return `<span class="badge ${cls}"><span class="badge-dot"></span>${status}</span>`;
    },

    progressHtml(value, status) {
        const progressMap = {
            'IN FORCE': 100, 'DONE': 100, 'DISCHARGED': 100, 'SETTLED': 100, 'IN PROGRESS': 50, 'PENDING': 10,
            'ON HOLD': 30, 'REVIEW BY HOD': 80, 'REVIEW BY BOS': 80,
            'PREPARATION DOC BY FINANCE': 20, 'SUBMISSION DOC TO BANK': 70, 'REVIEW BY BANK': 70,
            'DECLINED': 100, 'DECLINED BY BANK': 100, 'DECLINED BY COMPANY': 100, 'CANCELLED BY BANK': 0
        };
        const statusColors = {
            'IN FORCE': '#16a34a',     // Emerald Green
            'DONE': '#0d9488',         // Forest Teal
            'DISCHARGED': '#64748b',   // Cool Slate Gray
            'SETTLED': '#64748b',      // Cool Slate Gray
            'IN PROGRESS': '#2563eb',  // Royal Blue
            'PENDING': '#d97706',      // Amber
            'ON HOLD': '#d97706',      // Amber
            'REVIEW BY HOD': '#8b5cf6',// Violet
            'REVIEW BY BOS': '#8b5cf6',
            'PREPARATION DOC BY FINANCE': '#3b82f6', // Light Blue
            'SUBMISSION DOC TO BANK': '#0284c7',     // Sky Blue
            'REVIEW BY BANK': '#0284c7',
            'DECLINED': '#dc2626',      // Red
            'DECLINED BY BANK': '#dc2626',
            'DECLINED BY COMPANY': '#dc2626',
            'CANCELLED BY BANK': '#dc2626'
        };
        let v = (value !== undefined && value !== null && value !== 0) ? value : (progressMap[status] !== undefined ? progressMap[status] : 0);
        let color = statusColors[status] || '#2563eb';
        return `<span style="display:inline-flex;align-items:center;gap:8px;font-size:12px">
            <span class="progress-bar-track-mini"><span class="progress-bar-fill-mini" style="width:${v}%;background:${color}"></span></span>
            <span style="font-weight:600;color:${color};font-variant-numeric:tabular-nums">${v}%</span>
        </span>`;
    },

    renderTable(data, columns, actionsFn) {
        const table = document.createElement('table');
        table.className = 'data-table';
        const thead = document.createElement('thead');
        const headerRow = document.createElement('tr');
        columns.forEach(col => {
            const th = document.createElement('th');
            th.textContent = col.label;
            headerRow.appendChild(th);
        });
        if (actionsFn) {
            const th = document.createElement('th');
            th.textContent = 'Actions';
            th.style.textAlign = 'right';
            headerRow.appendChild(th);
        }
        thead.appendChild(headerRow);
        table.appendChild(thead);
        const tbody = document.createElement('tbody');
        if (!data || data.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = columns.length + (actionsFn ? 1 : 0);
            td.style.textAlign = 'center';
            td.style.padding = '48px 20px';
            td.style.color = 'var(--text-muted)';
            td.innerHTML = `
                <div class="empty-state-wrap">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin:0 auto 8px;opacity:0.4;display:block">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                        <line x1="9" y1="9" x2="15" y2="15"/>
                        <line x1="15" y1="9" x2="9" y2="15"/>
                    </svg>
                    <div style="font-weight:500;font-size:13px;color:var(--text-2)">No records found</div>
                </div>`;
            tr.appendChild(td);
            tbody.appendChild(tr);
        } else {
            data.forEach((row, i) => {
                const tr = document.createElement('tr');
                columns.forEach(col => {
                    const td = document.createElement('td');
                    const val = col.key ? row[col.key] : '';
                    td.innerHTML = col.render ? col.render(val, row, i) : (val ?? '-');
                    tr.appendChild(td);
                });
                if (actionsFn) {
                    const td = document.createElement('td');
                    td.style.textAlign = 'right';
                    td.appendChild(actionsFn(row, i));
                    tr.appendChild(td);
                }
                tbody.appendChild(tr);
            });
        }
        table.appendChild(tbody);
        return table;
    },

    toggleSidebar() {
        document.querySelector('.sidebar')?.classList.toggle('open');
        document.querySelector('.sidebar-overlay')?.classList.toggle('open');
    },

    initSidebar() {
        const overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        overlay.onclick = this.toggleSidebar;
        document.body.appendChild(overlay);
        document.querySelectorAll('.hamburger-btn').forEach(btn => {
            btn.addEventListener('click', this.toggleSidebar);
        });
    },

    populateSelect(selectId, options, valueKey, labelKey, placeholder) {
        const sel = document.getElementById(selectId);
        if (!sel) return;
        sel.innerHTML = '';
        if (placeholder) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = placeholder;
            sel.appendChild(opt);
        }
        options.forEach(item => {
            const opt = document.createElement('option');
            opt.value = valueKey ? item[valueKey] : item;
            opt.textContent = labelKey ? item[labelKey] : item;
            sel.appendChild(opt);
        });
    },

    getFormData(formId) {
        const form = document.getElementById(formId);
        if (!form) return {};
        const data = {};
        const fields = form.querySelectorAll('[name]');
        fields.forEach(f => {
            const val = f.value.trim();
            if (f.type === 'number' || f.getAttribute('type') === 'number') {
                data[f.name] = val ? parseFloat(val) : null;
            } else {
                data[f.name] = val || null;
            }
        });
        return data;
    },

    setFormData(formId, data) {
        const form = document.getElementById(formId);
        if (!form) return;
        Object.keys(data).forEach(key => {
            const field = form.querySelector(`[name="${key}"]`);
            if (field) field.value = data[key] ?? '';
        });
    },

    resetForm(formId) {
        const form = document.getElementById(formId);
        if (form) form.reset();
    },

    csvEscape(v) {
        const s = String(v ?? '');
        if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes('\r')) {
            return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
    }
};
