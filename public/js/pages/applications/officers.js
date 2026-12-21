Object.assign(App, {
    createOfficersEditor() {
        const officersSection = document.getElementById('officers-section');
        const officersList = document.getElementById('officers-list');
        const officersCount = document.getElementById('officers-count');
        const officersEmpty = document.getElementById('officers-empty');

        const updateOfficerCount = () => {
            const n = officersList.querySelectorAll('[data-officer]').length;
            officersCount.textContent = n;
            officersEmpty.style.display = n ? 'none' : '';
        };

        const addOfficerRow = (officer = {}) => {
            const row = document.createElement('div');
            row.className = 'officer-row';
            row.setAttribute('data-officer', '');
            row.innerHTML = `
                <div class="officer-row-head">
                    <span class="officer-row-title">Officer</span>
                    <button type="button" class="btn-danger btn-xs" data-remove-officer>Remove</button>
                </div>
                <div class="form-row">
                    <div class="form-group"><label>Name</label><input data-field="name" placeholder="Officer name" /></div>
                    <div class="form-group"><label>Position</label><input data-field="position" placeholder="e.g. Branch Manager" /></div>
                </div>
                <div class="form-row">
                    <div class="form-group"><label>Contact Number</label><input data-field="contact" placeholder="e.g. 012-3456789" /></div>
                    <div class="form-group"><label>Office</label>
                        <select data-field="office">
                            <option value="">Select office</option>
                            <option>HQ</option>
                            <option>BRANCH</option>
                        </select>
                    </div>
                </div>`;
            row.querySelector('[data-field="name"]').value = officer.name || '';
            row.querySelector('[data-field="position"]').value = officer.position || '';
            row.querySelector('[data-field="contact"]').value = officer.contact || '';
            row.querySelector('[data-field="office"]').value = officer.office || '';
            row.querySelector('[data-remove-officer]').addEventListener('click', () => { row.remove(); updateOfficerCount(); });
            officersList.appendChild(row);
            updateOfficerCount();
        };

        const setOfficers = (arr) => {
            officersList.innerHTML = '';
            (Array.isArray(arr) ? arr : []).forEach(addOfficerRow);
            updateOfficerCount();
            officersSection.classList.toggle('open', officersList.children.length > 0);
        };

        const collectOfficers = () => {
            const out = [];
            officersList.querySelectorAll('[data-officer]').forEach(row => {
                const val = (f) => row.querySelector(`[data-field="${f}"]`)?.value.trim() || '';
                if (!val('name')) return;
                out.push({ name: val('name'), position: val('position'), contact: val('contact'), office: val('office') });
            });
            return out;
        };

        const parseOfficers = (raw) => {
            if (Array.isArray(raw)) return raw;
            if (typeof raw === 'string' && raw) {
                try { const p = JSON.parse(raw); return Array.isArray(p) ? p : []; } catch (_) { return []; }
            }
            return [];
        };

        document.getElementById('officers-toggle').addEventListener('click', () => officersSection.classList.toggle('open'));
        document.getElementById('btn-add-officer').addEventListener('click', (e) => {
            e.stopPropagation();
            officersSection.classList.add('open');
            addOfficerRow();
        });

        return {
            set: (raw) => setOfficers(parseOfficers(raw)),
            collect: collectOfficers
        };
    }
});
