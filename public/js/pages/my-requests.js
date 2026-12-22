Object.assign(App, {
    async renderMyRequests(el, isCurrent = () => true) {
        const esc = value => UI.escapeHtml(String(value ?? ''));
        el.innerHTML = '<p role="status">Loading your requests...</p>';
        let requests;
        try {
            requests = await DB.fetchMyChangeRequests();
        } catch (error) {
            if (!isCurrent()) return;
            el.innerHTML = `<div class="empty-state"><h3>Unable to load your requests</h3><p>${esc(UI.errorMessage(error))}</p><button class="btn-secondary" id="my-requests-retry">Retry</button></div>`;
            el.querySelector('button').onclick = () => this.renderMyRequests(el, isCurrent);
            return;
        }
        if (!isCurrent()) return;
        const statusInfo = {
            PENDING: { badge: 'hold', label: 'Waiting for review' },
            APPROVED: { badge: 'done', label: 'Approved' },
            REJECTED: { badge: 'declined', label: 'Rejected' }
        };
        const actionLabel = { CREATE: 'Add', UPDATE: 'Edit', DELETE: 'Delete' };
        const count = status => requests.filter(r => r.status === status).length;
        let filter = '';
        const render = () => {
            const shown = filter ? requests.filter(r => r.status === filter) : requests;
            el.querySelector('#my-requests-list').innerHTML = shown.length ? `<div class="bos-card-grid">${shown.map(cr => {
                const info = statusInfo[cr.status] || { badge: 'pending', label: cr.status };
                const reviewed = cr.status !== 'PENDING' && cr.reviewed_at;
                return `<div class="bos-card my-request-card">
                    <div class="bos-card-header">
                        <div>
                            <div class="bos-card-title">${esc(cr.summary || this.requestTitle(cr))}</div>
                            <div class="bos-card-company">${esc(actionLabel[cr.action] || cr.action)} ${esc((this.entityLabels[cr.entity] || cr.entity).toLowerCase())} · sent ${esc(UI.formatDate(cr.created_at))}</div>
                        </div>
                        <span class="badge ${info.badge}"><span class="badge-dot"></span>${esc(info.label)}</span>
                    </div>
                    ${reviewed ? `<div class="bos-notes-box">${cr.status === 'APPROVED' ? 'Approved' : 'Rejected'} by <b>${esc(cr.reviewed_by_email || 'a reviewer')}</b> on ${esc(UI.formatDate(cr.reviewed_at))}${cr.review_notes ? `<div class="my-request-note"><span>Review note</span>${esc(cr.review_notes)}</div>` : ''}</div>`
                        : cr.status === 'PENDING' ? '<div class="bos-notes-box">Not reviewed yet. The data stays unchanged until a HOD approves it.</div>' : ''}
                </div>`;
            }).join('')}</div>` : `<div class="empty-state"><h3>${requests.length ? 'No requests with this status' : 'No requests yet'}</h3><p>${requests.length ? 'Choose another status.' : 'Changes you submit for review will be listed here with their result.'}</p></div>`;
        };
        el.innerHTML = `
            <div class="module-header-bar">
                <div class="module-title-wrap">
                    <h2>My Requests</h2>
                    <p>Changes you submitted for HOD review and what happened to them</p>
                </div>
                <div class="summary-pills-bar">
                    <div class="pill-stat"><span class="pill-stat-label">Waiting</span><span class="pill-stat-val" style="color:var(--amber)">${count('PENDING')}</span></div>
                    <div class="pill-stat"><span class="pill-stat-label">Approved</span><span class="pill-stat-val" style="color:var(--green)">${count('APPROVED')}</span></div>
                    <div class="pill-stat"><span class="pill-stat-label">Rejected</span><span class="pill-stat-val" style="color:var(--red)">${count('REJECTED')}</span></div>
                </div>
            </div>
            <div class="filter-bar" style="margin-bottom:20px">
                <select id="my-requests-filter" aria-label="Filter by status">
                    <option value="">All requests</option>
                    <option value="PENDING">Waiting for review</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                </select>
            </div>
            <div id="my-requests-list"></div>`;
        el.querySelector('#my-requests-filter').onchange = e => { filter = e.target.value; render(); };
        render();
    }
});
