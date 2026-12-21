Object.assign(DB, {
    async fetchApplications(filters = {}) {
        const hasFilters = Object.keys(filters).length > 0;
        if (!hasFilters && this._cache) return this._cache;

        let query = supabaseClient
            .from('applications')
            .select('*')
            .order('created_at', { ascending: false });

        if (filters.status) query = query.eq('status', filters.status);
        if (filters.bank) query = query.eq('bank', filters.bank);
        if (filters.year) query = query.eq('year_application', parseInt(filters.year));
        if (filters.category) query = query.eq('category', filters.category);
        if (filters.search) {
            query = query.or(`company.ilike.%${filters.search}%,bank.ilike.%${filters.search}%`);
        }
        if (filters.company) query = query.eq('company', filters.company);
        if (filters.collateral_id) query = query.eq('collateral_id', filters.collateral_id);

        const { data, error } = await query;
        if (error) throw error;
        const result = data || [];

        if (!hasFilters) this._cache = result;
        return result;
    },

    async getApplication(id) {
        const { data, error } = await supabaseClient
            .from('applications')
            .select('*')
            .eq('id', id)
            .single();
        if (error) throw error;
        return data;
    },

    async _applicationTemplate() {
        if (this._appTemplate !== undefined) return this._appTemplate;
        let apps = this._cache;
        if (!apps) {
            const { data, error } = await supabaseClient
                .from('applications')
                .select('*')
                .limit(1);
            if (error) throw error;
            apps = data;
        }
        this._appTemplate = (apps && apps[0]) ? apps[0] : null;
        return this._appTemplate;
    },

    _filterApplicationPayload(payload, template) {
        if (!template) return payload || {};
        const allowed = new Set(Object.keys(template));
        for (const field of ['date_doc_sent_note', 'date_followup_note']) {
            if (payload?.[field] && !allowed.has(field)) {
                throw new Error('Date notes are not enabled yet. Run add_application_date_history.sql and reload before saving.');
            }
        }
        const filtered = {};
        Object.entries(payload || {}).forEach(([key, value]) => {
            if (allowed.has(key) && !['id', 'created_at', 'updated_at'].includes(key)) {
                filtered[key] = value;
            }
        });
        return filtered;
    },

    async insertApplication(app) {
        const template = await this._applicationTemplate();
        this._clearCache();
        const { data, error } = await supabaseClient
            .from('applications')
            .insert([this._filterApplicationPayload(app, template)])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async updateApplication(id, updates) {
        this._clearCache();
        updates.updated_at = new Date().toISOString();
        const { data, error } = await supabaseClient
            .from('applications')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async deleteApplication(id) {
        this._clearCache();
        const { error } = await supabaseClient
            .from('applications')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    }
});
