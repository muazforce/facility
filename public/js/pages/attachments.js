Object.assign(App, {
    async renderAttachments(el, isCurrent = () => true) {
        const esc = value => UI.escapeHtml(String(value ?? ''));
        el.innerHTML = '<p role="status">Loading attachments...</p>';
        let files;
        try {
            files = await DB.fetchAttachments();
        } catch (error) {
            if (!isCurrent()) return;
            el.innerHTML = `<div class="empty-state"><h3>Unable to load attachments</h3><p>${esc(error.message)}</p><button class="btn-secondary" id="attachments-retry">Retry</button></div>`;
            el.querySelector('button').onclick = () => this.renderAttachments(el, isCurrent);
            return;
        }
        if (!isCurrent()) return;
        el.innerHTML = `<section class="attachments-page">
            <h2>Attachments</h2>
            <p>Application files grouped by document type and application, including review submissions you can access.</p>
            <div class="filter-bar attachments-filters">
                <div><label for="attachments-search">Search</label><input id="attachments-search" type="search" placeholder="File, application, company or bank"></div>
                <div><label for="attachments-format">File type</label><select id="attachments-format"><option value="">All file types</option><option>PDF</option><option>Image</option><option>Other</option></select></div>
                <div><label for="attachments-company">Company</label><select id="attachments-company"><option value="">All companies</option>${[...new Set(files.map(f => f.company))].map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
                <button class="btn-secondary" id="attachments-clear">Clear filters</button>
            </div>
            <p id="attachments-count" role="status"></p><div id="attachments-list"></div>
        </section>`;
        const search = el.querySelector('#attachments-search');
        const format = el.querySelector('#attachments-format');
        const company = el.querySelector('#attachments-company');
        const render = () => {
            const query = search.value.trim().toLowerCase();
            const visible = files.filter(f => (!format.value || f.format === format.value) && (!company.value || f.company === company.value) &&
                [f.name, f.application, f.company, f.bank, f.year, f.type, f.state].join(' ').toLowerCase().includes(query));
            el.querySelector('#attachments-count').textContent = `${visible.length} of ${files.length} attachments`;
            const groups = new Map();
            visible.forEach(file => {
                const key = JSON.stringify([file.type, file.applicationId, file.company, file.application]);
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(file);
            });
            el.querySelector('#attachments-list').innerHTML = visible.length ? [...groups.values()].map(group => {
                const f = group[0];
                return `<section class="card attachment-group"><div class="card-header"><div>
                    <p>${esc(f.type)}</p><h3>${esc(f.application)}</h3>
                    <p>${esc([f.company, f.bank, f.year].filter(Boolean).join(' · '))}</p>
                    <p class="attachment-reference">Application reference: ${esc(f.applicationId)}</p>
                </div></div><ul class="attachment-files">${group.map(file => `<li>
                    <div><strong>${esc(file.name)}</strong><p>${esc(file.format)} · ${esc(file.state)}</p></div>
                    <a class="btn-secondary" href="${esc(file.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc('Open ' + file.name + ' (new tab)')}">Open file</a>
                </li>`).join('')}</ul></section>`;
            }).join('') : `<div class="empty-state"><h3>${files.length ? 'No matching attachments' : 'No attachments yet'}</h3><p>${files.length ? 'Try another search or clear the filters.' : 'Files uploaded through application forms will appear here after the application or review request is saved.'}</p></div>`;
        };
        search.oninput = render;
        format.onchange = company.onchange = render;
        el.querySelector('#attachments-clear').onclick = () => { search.value = format.value = company.value = ''; render(); };
        render();
    }
});
