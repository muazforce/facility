Object.assign(App, {
    async renderAuditTrail(el, isCurrent = () => true) {
        let page = 0;
        let filters = {};
        let version = 0;
        const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
        const label = value => value === 'hod' ? 'HOD' : String(value).replace(/_/g, ' ').toLowerCase().replace(/^./, char => char.toUpperCase());
        const value = (item, present = true) => {
            if (!present) return '(not present)';
            if (item === null || item === undefined) return '(empty)';
            if (item === '') return '(blank text)';
            if (typeof item === 'boolean') return item ? 'Yes' : 'No';
            if (Array.isArray(item)) return item.map(entry => value(entry)).join('\n\n') || '(empty)';
            if (typeof item === 'object') return Object.entries(item).map(([key, entry]) => `${label(key)}: ${value(entry)}`).join('\n');
            return String(item);
        };
        const options = values => values.map(item => `<option value="${item}">${label(item)}</option>`).join('');
        el.innerHTML = `
            <div class="module-header-bar"><div class="module-title-wrap"><h2>Audit Trail</h2>
                <p>A record of changes, decisions and the people behind them.</p></div><span class="audit-timezone">Singapore time · UTC+08:00</span></div>
            <form id="audit-filters" class="audit-filters">
                <div class="audit-primary-filters">
                <label>User email<input name="actor_email" type="search" placeholder="Search by email..."></label>
                <label>Entity<select name="entity"><option value="">All entities</option>${options(['application', 'company', 'bank', 'collateral', 'user_profile', 'page_permission', 'chart_setting', 'legacy_proposal', 'date_history'])}</select></label>
                <label>Action<select name="action"><option value="">All actions</option>${options(['SUBMITTED', 'APPROVED', 'REJECTED', 'RESTORED', 'CREATED', 'UPDATED', 'DELETED', 'REQUEST_UPDATED', 'REQUEST_DELETED'])}</select></label>
                <div class="audit-filter-actions"><button class="btn-primary" type="submit">Search audit</button><button class="btn-secondary" type="reset">Clear filters</button></div>
                </div>
                <details class="audit-advanced"><summary>Date &amp; reference filters</summary><div class="audit-advanced-fields">
                <label>From date<input name="from" type="date"></label><label>To date<input name="to" type="date"></label>
                <label>Record / application ID<input name="record_id" placeholder="Full record UUID"></label>
                <label>Request ID<input name="request_id" placeholder="Full request UUID"></label>
                <label>Transaction ID<input name="transaction_id" placeholder="Transaction ID"></label>
                </div></details>
            </form>
            <section class="audit-ledger" aria-label="Audit activity">
                <div class="audit-ledger-title"><div><h3>Activity history</h3><p id="audit-message" role="status" aria-live="polite"></p></div><span>Latest first</span></div>
                <div class="audit-columns" aria-hidden="true"><span>Action</span><span>Record</span><span>Handled by</span><span>Date &amp; time</span><span></span></div>
                <div id="audit-events"></div>
                <div class="audit-pagination"><span id="audit-page"></span><div><button id="audit-prev" class="btn-secondary" type="button">Previous</button><button id="audit-next" class="btn-secondary" type="button">Next</button></div></div>
            </section>`;
        const form = el.querySelector('#audit-filters');
        const message = el.querySelector('#audit-message');
        const events = el.querySelector('#audit-events');
        const previous = el.querySelector('#audit-prev');
        const next = el.querySelector('#audit-next');
        const renderDiff = differences => `<div class="audit-diff-head" aria-hidden="true"><span>Field</span><span>Before</span><span>After</span></div><dl class="audit-diff">${Object.entries(differences || {}).map(([key, diff]) => `
            <div><dt>${esc(label(key))}</dt><dd class="audit-before"><b>Before</b><pre>${esc(value(diff.before, diff.before_present))}</pre></dd><dd class="audit-after"><b>After</b><pre>${esc(value(diff.after, diff.after_present))}</pre></dd></div>`).join('')}</dl>`;
        const load = async () => {
            const ticket = ++version;
            previous.disabled = next.disabled = true;
            events.setAttribute('aria-busy', 'true');
            message.textContent = 'Loading audit events...';
            try {
                const result = await DB.fetchAuditEvents(filters, page);
                if (!isCurrent() || ticket !== version) return;
                message.textContent = `${result.count.toLocaleString()} matching events`;
                events.innerHTML = result.events.length ? result.events.map(event => {
                    const snapshot = event.after_snapshot || event.before_snapshot || {};
                    const proposed = event.source_table === 'change_requests' ? Object.fromEntries(Object.entries(snapshot.payload || {}).map(([key, item]) => [key, {
                        before: snapshot.before_payload?.[key], after: item,
                        before_present: !!snapshot.before_payload && Object.hasOwn(snapshot.before_payload, key), after_present: true
                    }])) : null;
                    const timestamp = new Intl.DateTimeFormat('en-SG', { timeZone: 'Asia/Singapore', dateStyle: 'medium', timeStyle: 'long' }).format(new Date(event.occurred_at));
                    const actionTone = ['APPROVED', 'CREATED'].includes(event.action) ? 'positive' : ['REJECTED', 'DELETED', 'REQUEST_DELETED'].includes(event.action) ? 'negative' : event.action === 'SUBMITTED' ? 'pending' : 'neutral';
                    const recordTitle = event.summary || snapshot.name_facility || snapshot.company || snapshot.name || snapshot.email || label(event.entity);
                    return `<details class="audit-event">
                        <summary class="audit-event-summary" aria-label="View changes and handling details">
                            <span class="audit-action audit-action-${actionTone}">${esc(label(event.action))}</span>
                            <span class="audit-record"><strong>${esc(recordTitle)}</strong><span>${esc(label(event.entity))}</span></span>
                            <span class="audit-actor"><strong>${esc(event.actor_name || event.actor_email || (event.actor_id ? 'Unknown user' : 'Database / system'))}</strong><span>${esc(event.actor_name && event.actor_email ? event.actor_email : label(event.actor_role || 'unknown role'))}</span></span>
                            <time datetime="${esc(event.occurred_at)}">${esc(timestamp)}</time><span class="audit-chevron" aria-hidden="true">›</span>
                        </summary>
                        <div class="audit-event-body">
                            ${event.source_table === 'change_requests' ? `<div class="audit-handling"><div><span>Requested by</span><strong>${esc(snapshot.requested_by_email || snapshot.requested_by || 'Not recorded')}</strong></div><div><span>Reviewed by</span><strong>${esc(snapshot.reviewed_by_email || snapshot.reviewed_by || 'Not yet reviewed')}</strong></div><div class="audit-review-note"><span>Review note</span><p>${esc(snapshot.review_notes || 'None recorded')}</p></div></div>` : ''}
                            ${proposed ? `<div class="audit-section-title"><h4>Proposed changes</h4><p>Requested values take effect only after approval.</p></div>${renderDiff(proposed)}` : `<div class="audit-section-title"><h4>Changes made</h4><p>Values saved by this action.</p></div>${renderDiff(event.field_changes)}`}
                            ${proposed ? `<details class="audit-supporting"><summary>Workflow changes</summary>${renderDiff(event.field_changes)}</details>` : ''}
                            <details class="audit-supporting"><summary>Event references</summary><dl class="audit-meta">
                            <div><dt>Event ID</dt><dd>${esc(event.id)}</dd></div><div><dt>User ID</dt><dd>${esc(event.actor_id || 'No authenticated user')}</dd></div>
                            <div><dt>Entity / source</dt><dd>${esc(event.entity)} / ${esc(event.source_table)}</dd></div>
                            <div><dt>Record ID</dt><dd>${esc(event.record_id || 'Not yet assigned')}</dd></div><div><dt>Request ID</dt><dd>${esc(event.request_id || 'No request')}</dd></div>
                            <div><dt>Transaction ID</dt><dd>${esc(event.transaction_id)}</dd></div>
                            <div><dt>Server timestamp (UTC)</dt><dd>${esc(event.occurred_at)}</dd></div>
                            </dl></details>
                            <details class="audit-supporting"><summary>Full before / after snapshots</summary><div class="audit-snapshots"><div><h4>Before</h4><pre>${esc(JSON.stringify(event.before_snapshot, null, 2))}</pre></div><div><h4>After</h4><pre>${esc(JSON.stringify(event.after_snapshot, null, 2))}</pre></div></div></details>
                        </div>
                    </details>`;
                }).join('') : '<div class="empty-state"><h3>No matching audit events</h3><p>Try different filters. Events appear after changes are saved with audit logging enabled.</p></div>';
                el.querySelector('#audit-page').textContent = `Page ${page + 1} of ${Math.max(1, Math.ceil(result.count / 50))}`;
                previous.disabled = page === 0;
                next.disabled = (page + 1) * 50 >= result.count;
            } catch (error) {
                if (!isCurrent() || ticket !== version) return;
                events.innerHTML = '';
                el.querySelector('#audit-page').textContent = '';
                message.textContent = `Unable to load audit events. ${UI.errorMessage(error)} Use Search audit to retry.`;
            } finally {
                if (ticket === version) events.setAttribute('aria-busy', 'false');
            }
        };
        form.addEventListener('submit', event => {
            event.preventDefault();
            const selected = Object.fromEntries(new FormData(form));
            for (const key of Object.keys(selected)) selected[key] = selected[key].trim();
            if (['record_id', 'request_id'].some(key => selected[key] && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(selected[key]))) {
                form.querySelector('.audit-advanced').open = true;
                message.textContent = 'Enter a complete UUID for the record or request ID.'; return;
            }
            if (selected.from && selected.to && selected.from > selected.to) { message.textContent = 'From date must be before or equal to To date.'; return; }
            filters = selected; page = 0; load();
        });
        form.addEventListener('reset', () => { filters = {}; page = 0; load(); });
        previous.addEventListener('click', () => { if (page > 0) { page--; load(); } });
        next.addEventListener('click', () => { page++; load(); });
        await load();
    }
});
