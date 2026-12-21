Object.assign(DB, {
    async fetchAuditEvents(filters = {}, page = 0) {
        let query = supabaseClient.from('audit_events').select('*', { count: 'exact' })
            .order('occurred_at', { ascending: false }).order('id', { ascending: false });
        for (const key of ['entity', 'action', 'record_id', 'request_id', 'transaction_id']) {
            if (filters[key]) query = query.eq(key, filters[key]);
        }
        if (filters.actor_email) query = query.ilike('actor_email', `%${filters.actor_email.replace(/[\\%_]/g, '\\$&')}%`);
        if (filters.from) query = query.gte('occurred_at', `${filters.from}T00:00:00+08:00`);
        if (filters.to) query = query.lte('occurred_at', `${filters.to}T23:59:59.999999+08:00`);
        const { data, count, error } = await query.range(page * 50, page * 50 + 49);
        if (error) throw error;
        return { events: data || [], count: count || 0 };
    }
});
