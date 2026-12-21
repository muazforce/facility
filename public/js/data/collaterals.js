Object.assign(DB, {
    async fetchCollaterals() {
        const { data, error } = await supabaseClient
            .from('collaterals')
            .select('*')
            .order('name', { ascending: true });
        if (error) throw error;
        return data || [];
    },

    async insertCollateral(collateral) {
        const { data, error } = await supabaseClient
            .from('collaterals')
            .insert([collateral])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async updateCollateral(id, updates) {
        updates.updated_at = new Date().toISOString();
        const { data, error } = await supabaseClient
            .from('collaterals')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async deleteCollateral(id) {
        const { error } = await supabaseClient
            .from('collaterals')
            .delete()
            .eq('id', id);
        if (error) throw error;
        return true;
    }
});
