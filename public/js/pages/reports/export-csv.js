Object.assign(App, {
    async exportApplicationsCsv(period) {
        try {
            const apps = DB.filterApplicationsByYear(await DB.fetchApplications(), period);
            if (!apps.length) {
                UI.showToast('No applications in the selected period.', 'error');
                return;
            }
            const headers = ['Company', 'Year', 'Bank', 'BFR', 'Type', 'Facility', 'Collateral', 'Status', 'Requested', 'Approved', 'Progress', 'Decline Reason'];
            const rows = apps.map(a => [
                a.company, a.year_application, a.bank, a.bfr, a.type_facility, a.name_facility,
                a.collateral || '', a.status, a.total_requested, a.total_approved, a.progress, a.decline_reason
            ]);
            const csv = [headers.join(','), ...rows.map(r => r.map(v => UI.csvEscape(v)).join(','))].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `fmdata_export${period ? '_' + this.periodLabel(period, '-') : ''}_${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            UI.showToast('Data exported successfully', 'success');
        } catch (err) {
            UI.showToast('Export error: ' + UI.errorMessage(err), 'error');
        }
    }
});
