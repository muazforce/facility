Object.assign(DB, {
    async fetchProfiles() {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
    },

    async createUser(email, password, role) {
        const tempClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
                storageKey: 'sb-create-user-temp'
            }
        });

        const { data, error } = await tempClient.auth.signUp({ email, password });
        if (error) throw error;

        const user = data?.user;
        if (!user?.id) throw new Error('Could not create user account');
        if (Array.isArray(user.identities) && user.identities.length === 0) {
            throw new Error('This email is already registered');
        }

        const { error: profileError } = await supabaseClient
            .from('profiles')
            .upsert({
                id: user.id,
                email,
                role,
                updated_at: new Date().toISOString()
            }, { onConflict: 'id' });
        if (profileError) throw profileError;

        try { await tempClient.auth.signOut(); } catch (_) { }

        return { id: user.id, email, role, needsConfirmation: !data.session };
    },

    async updateProfileRole(id, role) {
        const { data, error } = await supabaseClient
            .from('profiles')
            .update({ role, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async updateProfileReviewer(id, canReview) {
        const { data, error } = await supabaseClient
            .from('profiles')
            .update({ can_review: !!canReview, updated_at: new Date().toISOString() })
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    }
});
