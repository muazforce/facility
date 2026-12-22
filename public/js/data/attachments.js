Object.assign(DB, {
    async uploadCancellationLetter(file) {
        const cfg = typeof CLOUDINARY !== 'undefined' ? CLOUDINARY : {};
        if (!cfg.cloudName || !cfg.uploadPreset ||
            cfg.cloudName === 'YOUR_CLOUD_NAME' || cfg.uploadPreset === 'YOUR_UNSIGNED_PRESET') {
            throw new Error('File upload is not set up yet. Please contact the system admin.');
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
            throw new Error('Could not upload the file. Please try again.');
        }
        return result.secure_url;
    },

    async getCancellationLetterUrl(url) {
        return url || null;
    }
});
