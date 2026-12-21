Object.assign(DB, {
    async fetchPagePermissions(role = 'staff') {
        const { data, error } = await supabaseClient
            .from('page_permissions')
            .select('*')
            .eq('role', role);
        if (error) throw error;
        return data || [];
    },

    async updatePagePermission(id, isAllowed) {
        const { data, error } = await supabaseClient
            .from('page_permissions')
            .update({ is_allowed: isAllowed, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async fetchChartVisibility() {
        const { data, error } = await supabaseClient
            .from('chart_visibility')
            .select('*')
            .order('chart_key', { ascending: true });
        if (error) throw error;
        return data || [];
    },

    async updateChartVisibility(id, isVisible) {
        const { data, error } = await supabaseClient
            .from('chart_visibility')
            .update({ is_visible: isVisible, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    }
});
