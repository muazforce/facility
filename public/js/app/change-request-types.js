Object.assign(App, {
    entityLabels: { application: 'Application', company: 'Company', bank: 'Bank', collateral: 'Collateral' },

    reviewableActions: {
        application: ['CREATE', 'UPDATE', 'DELETE'],
        company: ['CREATE', 'DELETE'],
        bank: ['CREATE', 'UPDATE', 'DELETE'],
        collateral: ['CREATE', 'UPDATE', 'DELETE']
    },

    requestFieldLabels: {
        company: 'Company', bank: 'Bank', type_facility: 'Type of Facility', name_facility: 'Name of Facility',
        category: 'Category', year_application: 'Year', bfr: 'BFR', profit_rate: 'Profit Rate', rate_tenure: 'Tenure',
        status: 'Status', collateral: 'Collateral', total_requested: 'Total Requested', total_approved: 'Total Approved',
        app_details: 'Details', hold_reason: 'Hold Reason', decline_reason: 'Decline Reason', cancel_reason: 'Cancellation Reason', discharge_note: 'Discharged Note', discharge_note_text: 'Discharge Note Details', officers: 'Officers', annual_review: 'Annual Review',
        bank_cancellation_letter: 'Bank Cancellation Letter', bank_cancellation_letter_path: 'Bank Letter File', bank_cancellation_letter_name: 'Bank Letter Name',
        name: 'Name', description: 'Description', bfr_current: 'BFR Current', bfr_previous: 'BFR Previous',
        property_detail: 'Property Detail', date_doc_sent: 'Doc Sent', date_followup: 'Last Follow-up', date_doc_sent_note: 'Document sent note', date_followup_note: 'Follow-up note', date_updated: 'Date Updated', notes: 'Notes', collateral_id: 'Collateral ID'
    },

    isReviewableRequest(cr) {
        if (!(this.reviewableActions[cr.entity] || []).includes(cr.action)) return false;
        if (cr.action !== 'CREATE' && !cr.record_id) return false;
        if (cr.action === 'DELETE') return true;
        return Object.entries(cr.payload || {}).some(([key, value]) =>
            !['id', 'created_at', 'updated_at', 'type_facility_custom'].includes(key) &&
            (cr.action === 'CREATE' || !cr.before_payload || JSON.stringify(value) !== JSON.stringify(cr.before_payload[key])));
    },

    requestTitle(cr) {
        const p = cr.payload || {}, b = cr.before_payload || {};
        if (cr.entity === 'application') {
            return `${p.company ?? b.company ?? 'Application'} · ${p.type_facility ?? b.type_facility ?? 'Facility'}`;
        }
        return `${this.entityLabels[cr.entity] || cr.entity} · ${p.name ?? b.name ?? cr.summary ?? ''}`;
    }
});
