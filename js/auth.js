const Auth = {
    session: null,
    profile: null,

    async init() {
        const { data: { session: stored } } = await supabaseClient.auth.getSession();
        this.idleExpired = !!stored && !(await IdleSession.checkStoredSession());
        const session = this.idleExpired ? null : stored;
        this.session = session;
        if (session) {
            await this.loadProfile();
        }
        return session;
    },

    async login(email, password) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        this.session = data.session;
        await this.loadProfile();
        return data.session;
    },

    async loadProfile() {
        const user = this.getUser();
        if (!user) return;

        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

        if (error) throw error;

        if (data) {
            this.profile = data;
        } else {
            const { data: allProfiles } = await supabaseClient
                .from('profiles')
                .select('id')
                .limit(1);
            const isFirstUser = !allProfiles || allProfiles.length === 0;
            const role = isFirstUser ? 'super_admin' : 'staff';
            const { data: newProfile, error: insertError } = await supabaseClient
                .from('profiles')
                .insert([{ id: user.id, email: this.getEmail(), role }])
                .select()
                .single();
            if (insertError) {
                const { data: retry } = await supabaseClient
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .maybeSingle();
                this.profile = retry;
            } else {
                this.profile = newProfile;
            }
        }
    },

    async logout() {
        IdleSession.stop();
        IdleSession.clear();
        try {
            await supabaseClient.auth.signOut();
        } catch (_) { }
        this.session = null;
        this.profile = null;
        window.location.href = 'pages/login.html';
    },

    getUser() {
        return this.session?.user ?? null;
    },

    getEmail() {
        return this.session?.user?.email ?? '';
    },

    isAuthenticated() {
        return !!this.session;
    },

    getRole() {
        return this.profile?.role || 'staff';
    },

    // Same rule as public.can_review_application_edits() in add_hod_role.sql.
    isReviewer() {
        if (!this.isAuthenticated()) return false;
        const role = this.getRole();
        return role === 'super_admin' || role === 'hod' || (role === 'staff' && this.profile?.can_review === true);
    },

    async canReviewChanges() {
        return this.isReviewer();
    },

    getRoleLabel() {
        return Auth.roleLabel(this.getRole(), this.profile?.can_review);
    },

    roleLabel(role, canReview = false) {
        if (role === 'super_admin') return 'Super Admin';
        if (role === 'hod') return 'HOD';
        return canReview ? 'Staff (HOD)' : 'Staff';
    },

    isSuperAdmin() {
        return this.getRole() === 'super_admin';
    }
};
