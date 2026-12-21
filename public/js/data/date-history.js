Object.assign(DB, {
    async fetchApplicationDateHistory(id) {
        const rows = [];
        for (let offset = 0; ; offset += 500) {
            const { data, error } = await supabaseClient.from('application_date_history')
                .select('id,field_name,previous_date,new_date,recorded_at,recorded_by_email,source,note,edited_at,edited_by_email')
                .eq('application_id', id).is('deleted_at', null).order('recorded_at', { ascending: false })
                .order('id', { ascending: false }).range(offset, offset + 499);
            if (error) throw error;
            rows.push(...(data || []));
            if (!data || data.length < 500) return rows;
        }
    },

    async editApplicationDateHistory(id, newDate, note) {
        const { error } = await supabaseClient.rpc('edit_application_date_history', { p_id: id, p_new_date: newDate || null, p_note: note || null });
        if (error) throw error;
        this._clearCache();
    },

    async deleteApplicationDateHistory(id) {
        const { error } = await supabaseClient.rpc('delete_application_date_history', { p_id: id });
        if (error) throw error;
        this._clearCache();
    }
});
