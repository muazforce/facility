Object.assign(UI, {
    daysBetween(a, b) {
        const toUtc = value => { const [y, m, d] = String(value).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
        return Math.round((toUtc(b) - toUtc(a)) / 86400000);
    },

    todaySgt() {
        return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' });
    },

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
                if (typeof options.onChange === 'function') { try { await options.onChange(); } catch (_) { } }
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
    }
});
