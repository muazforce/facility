Object.assign(DB, {
    async fetchChangeRequests() {
        const { data, error } = await supabaseClient
            .from('change_requests')
            .select('*')
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
    },

    async fetchMyChangeRequests() {
        const userId = Auth.getUser()?.id;
        if (!userId) return [];
        const { data, error } = await supabaseClient
            .from('change_requests')
            .select('*')
            .eq('requested_by', userId)
            .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
    },

    async insertChangeRequest(cr) {
        const { data, error } = await supabaseClient
            .from('change_requests')
            .insert([cr])
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async updateChangeRequest(id, updates) {
        const { data, error } = await supabaseClient
            .from('change_requests')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error) throw error;
        return data;
    },

    async saveChange(entity, action, recordId, payload, summary, original) {
        if (entity === 'application' && action === 'UPDATE') {
            const originalRecord = original || await this.getApplication(recordId);
            const { data, error } = await supabaseClient.rpc('submit_application_edit', {
                p_record_id: recordId,
                p_payload: this._filterApplicationPayload(payload, originalRecord),
                p_original: originalRecord,
                p_summary: summary || ''
            });
            if (error) throw error;
            const queued = data?.status === 'PENDING';
            if (data && !queued) this._clearCache();
            return { queued, unchanged: !data, data };
        }
        if (Auth.isSuperAdmin()) {
            const data = await this._applyChange(entity, action, recordId, payload || {});
            return { queued: false, data };
        }
        const before = (action === 'UPDATE' || action === 'DELETE') && recordId
            ? await this._fetchRecord(entity, recordId) : null;
        const data = await this.insertChangeRequest({
            entity,
            action,
            record_id: action === 'CREATE' ? null : (recordId || null),
            payload: payload || {},
            before_payload: before,
            summary: summary || '',
            status: 'PENDING',
            requested_by: Auth.getUser()?.id || null,
            requested_by_email: Auth.getEmail() || null
        });
        return { queued: true, data };
    },

    async approveChangeRequest(id, notes) {
        if (!await Auth.canReviewChanges()) throw new Error('HOD Review access is required');
        const { data: cr, error } = await supabaseClient
            .from('change_requests')
            .select('*')
            .eq('id', id)
            .single();
        if (error) throw error;
        if (cr.status !== 'PENDING') throw new Error('This request has already been reviewed');
        if (cr.requested_by === Auth.getUser()?.id) throw new Error('Another reviewer must review your changes');
        if (cr.entity === 'application' && cr.action === 'UPDATE') {
            return this.reviewApplicationEdit(id, 'APPROVED', notes);
        }

        let before = null;
        if ((cr.action === 'UPDATE' || cr.action === 'DELETE') && cr.record_id) {
            before = await this._fetchRecord(cr.entity, cr.record_id);
        }

        const result = await this._applyChange(cr.entity, cr.action, cr.record_id, cr.payload || {});
        const appliedId = (result && result.id) ? result.id : (cr.record_id || null);

        return this.updateChangeRequest(id, {
            status: 'APPROVED',
            review_notes: notes || null,
            before_payload: before || null,
            applied_record_id: appliedId,
            reviewed_by: Auth.getUser()?.id || null,
            reviewed_by_email: Auth.getEmail() || null,
            reviewed_at: new Date().toISOString()
        });
    },

    async rejectChangeRequest(id, notes) {
        if (!await Auth.canReviewChanges()) throw new Error('HOD Review access is required');
        const { data: cr, error } = await supabaseClient.from('change_requests').select('*').eq('id', id).single();
        if (error) throw error;
        if (cr.status !== 'PENDING') throw new Error('This request has already been reviewed');
        if (cr.requested_by === Auth.getUser()?.id) throw new Error('Another reviewer must review your changes');
        if (cr.entity === 'application' && cr.action === 'UPDATE') {
            return this.reviewApplicationEdit(id, 'REJECTED', notes);
        }
        return this.updateChangeRequest(id, {
            status: 'REJECTED',
            review_notes: notes || null,
            reviewed_by: Auth.getUser()?.id || null,
            reviewed_by_email: Auth.getEmail() || null,
            reviewed_at: new Date().toISOString()
        });
    },

    async restoreChangeRequest(id) {
        if (!Auth.isSuperAdmin()) throw new Error('Only HOD can restore');
        const { data: cr, error } = await supabaseClient
            .from('change_requests')
            .select('*')
            .eq('id', id)
            .single();
        if (error) throw error;
        if (cr.status === 'PENDING') throw new Error('This request is already pending');
        if (cr.entity === 'application' && cr.action === 'UPDATE') {
            return this.reviewApplicationEdit(id, 'RESTORE');
        }

        if (cr.status === 'APPROVED') {
            await this._revertChange(cr);
        }

        return this.updateChangeRequest(id, {
            status: 'PENDING',
            applied_record_id: null,
            restored_by: Auth.getUser()?.id || null,
            restored_by_email: Auth.getEmail() || null,
            restored_at: new Date().toISOString()
        });
    },

    async reviewApplicationEdit(id, decision, notes) {
        const { data, error } = await supabaseClient.rpc('review_application_edit', {
            p_request_id: id, p_decision: decision, p_notes: notes || null
        });
        if (error) throw error;
        this._clearCache();
        return data;
    },

    async _applyChange(entity, action, recordId, payload) {
        switch (entity) {
            case 'application':
                if (action === 'CREATE') {
                    if (payload.company) {
                        try { await this.insertCompany(payload.company); } catch (_) { }
                    }
                    return this.insertApplication(payload);
                }
                if (action === 'UPDATE') return this.updateApplication(recordId, payload);
                if (action === 'DELETE') return this.deleteApplication(recordId);
                break;
            case 'company':
                if (action === 'CREATE') return this.insertCompany(payload.name);
                if (action === 'DELETE') return this.deleteCompany(recordId);
                break;
            case 'bank':
                if (action === 'CREATE') return this.insertBank(payload);
                if (action === 'UPDATE') return this.updateBank(recordId, payload);
                if (action === 'DELETE') return this.deleteBank(recordId);
                break;
            case 'collateral':
                if (action === 'CREATE') return this.insertCollateral(payload);
                if (action === 'UPDATE') return this.updateCollateral(recordId, payload);
                if (action === 'DELETE') return this.deleteCollateral(recordId);
                break;
        }
        throw new Error(`Unsupported change: ${entity} ${action}`);
    },

    async _revertChange(cr) {
        const before = this._stripMeta(cr.before_payload);
        switch (cr.entity) {
            case 'application':
                if (cr.action === 'CREATE') { if (cr.applied_record_id) await this.deleteApplication(cr.applied_record_id); }
                else if (cr.action === 'UPDATE') { if (cr.record_id && cr.before_payload) await this.updateApplication(cr.record_id, this._stripMeta(cr.before_payload)); }
                else if (cr.action === 'DELETE') { if (cr.before_payload) await this.insertApplication(before); }
                break;
            case 'company':
                if (cr.action === 'CREATE') { if (cr.applied_record_id) await this.deleteCompany(cr.applied_record_id); }
                else if (cr.action === 'DELETE') { if (cr.before_payload) await this.insertCompany(cr.before_payload.name); }
                break;
            case 'bank':
                if (cr.action === 'CREATE') { if (cr.applied_record_id) await this.deleteBank(cr.applied_record_id); }
                else if (cr.action === 'UPDATE') { if (cr.record_id && cr.before_payload) await this.updateBank(cr.record_id, this._stripMeta(cr.before_payload)); }
                else if (cr.action === 'DELETE') { if (cr.before_payload) await this.insertBank(before); }
                break;
            case 'collateral':
                if (cr.action === 'CREATE') { if (cr.applied_record_id) await this.deleteCollateral(cr.applied_record_id); }
                else if (cr.action === 'UPDATE') { if (cr.record_id && cr.before_payload) await this.updateCollateral(cr.record_id, this._stripMeta(cr.before_payload)); }
                else if (cr.action === 'DELETE') { if (cr.before_payload) await this.insertCollateral(before); }
                break;
        }
    },

    _entityTable(entity) {
        return { application: 'applications', company: 'companies', bank: 'banks', collateral: 'collaterals' }[entity] || null;
    },

    async _fetchRecord(entity, id) {
        const table = this._entityTable(entity);
        if (!table || !id) return null;
        const { data } = await supabaseClient.from(table).select('*').eq('id', id).maybeSingle();
        return data || null;
    },

    _stripMeta(record) {
        if (!record) return record;
        const clean = { ...record };
        delete clean.created_at;
        delete clean.updated_at;
        return clean;
    }
});
