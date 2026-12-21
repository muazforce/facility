Object.assign(DB, {
    async fetchAttachments() {
        const readAll = async (table) => {
            const rows = [];
            for (let offset = 0; ; offset += 500) {
                const { data, error } = await supabaseClient.from(table).select('*')
                    .order('id', { ascending: true }).range(offset, offset + 499);
                if (error) throw error;
                rows.push(...(data || []));
                if (!data || data.length < 500) return rows;
            }
        };
        const [applications, requests] = await Promise.all([readAll('applications'), readAll('change_requests')]);
        const files = new Map();
        const add = (app, state, id) => {
            const url = app?.bank_cancellation_letter_path;
            if (!url || files.has(url)) return;
            let safeUrl;
            try { safeUrl = new URL(url); } catch { return; }
            if (safeUrl.protocol !== 'https:' && safeUrl.protocol !== 'http:') return;
            const name = app.bank_cancellation_letter_name || 'Bank cancellation letter';
            const extension = (name.includes('.') ? name : safeUrl.pathname).split('.').pop().toLowerCase();
            const format = extension === 'pdf' ? 'PDF' : ['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'avif'].includes(extension) ? 'Image' : 'Other';
            files.set(url, { url: safeUrl.href, name, format, type: 'Bank cancellation letter',
                application: app.name_facility || app.type_facility || 'Unnamed application',
                company: app.company || 'Unknown company', bank: app.bank || '',
                year: app.year_application || '', state, applicationId: id || '' });
        };
        applications.forEach(app => add(app, 'Current', app.id));
        requests.filter(r => r.entity === 'application').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).forEach(r => {
            add({ ...r.before_payload, ...r.payload }, r.status || 'PENDING', r.record_id || r.applied_record_id || r.id);
            add(r.before_payload, 'Previous version', r.record_id || r.id);
        });
        return [...files.values()].sort((a, b) => a.company.localeCompare(b.company) || a.application.localeCompare(b.application));
    },

    async uploadCancellationLetter(file) {
        const cfg = typeof CLOUDINARY !== 'undefined' ? CLOUDINARY : {};
        if (!cfg.cloudName || !cfg.uploadPreset ||
            cfg.cloudName === 'YOUR_CLOUD_NAME' || cfg.uploadPreset === 'YOUR_UNSIGNED_PRESET') {
            throw new Error('Cloudinary belum dikonfigurasi. Isi cloudName dan uploadPreset dalam js/cloudinary.js');
        }
        const form = new FormData();
        form.append('file', file);
        form.append('upload_preset', cfg.uploadPreset);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/auto/upload`, {
            method: 'POST',
            body: form
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(result.error?.message || 'Cloudinary upload failed');
        }
        return result.secure_url;
    },

    async getCancellationLetterUrl(url) {
        return url || null;
    }
});
