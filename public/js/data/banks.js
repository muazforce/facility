Object.assign(DB, {
    async fetchBanks() {
        const { data, error } = await supabaseClient
            .from('banks')
            .select('*')
            .order('bfr_current', { ascending: true });
        if (error) throw error;
        return data || [];
    },

    async insertBank(bank) {
        const { data, error } = await supabaseClient
            .from('banks')
            .insert([bank])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async updateBank(id, updates) {
        this._clearCache();
        updates.updated_at = new Date().toISOString();
        const { data, error } = await supabaseClient
            .from('banks')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async deleteBank(id) {
        this._clearCache();
        const { error } = await supabaseClient
            .from('banks')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    }
});
