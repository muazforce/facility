Object.assign(DB, {
    async getDashboardStats() {
        const apps = await this.fetchApplications();
        const total = apps.length;
        const done = apps.filter(a => a.status === 'IN FORCE' || a.status === 'DONE');
        const settled = apps.filter(a => a.status === 'DISCHARGED' || a.status === 'SETTLED');
        const inProgress = apps.filter(a => ['IN PROGRESS', 'PREPARATION DOC BY FINANCE', 'SUBMISSION DOC TO BANK', 'REVIEW BY BANK'].includes(a.status));
        const declined = apps.filter(a => a.status === 'DECLINED' || a.status === 'DECLINED BY BANK' || a.status === 'DECLINED BY COMPANY');
        const cancelled = apps.filter(a => a.status === 'CANCELLED BY BANK');
        const hold = apps.filter(a => ['ON HOLD','REVIEW BY BOS','REVIEW BY HOD','PENDING'].includes(a.status));
        const totalRequested = apps.reduce((s, a) => s + this._n(a.total_requested), 0);
        const totalApproved = apps.reduce((s, a) => s + (['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED'].includes(a.status) ? this._n(a.total_approved) : 0), 0);

        const now = new Date();
        let slaTotalDays = 0;
        let slaCount = 0;
        const stuckApps = [];

        apps.forEach(a => {
            const startDate = a.date_doc_sent ? new Date(a.date_doc_sent) : (a.created_at ? new Date(a.created_at) : null);
            const endDate = a.date_updated ? new Date(a.date_updated) : now;
            
            if (startDate) {
                const days = Math.max(1, Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)));
                if (['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED', 'DECLINED', 'DECLINED BY BANK', 'DECLINED BY COMPANY', 'CANCELLED BY BANK'].includes(a.status)) {
                    slaTotalDays += days;
                    slaCount++;
                } else if (days > 14) {
                    stuckApps.push({ ...a, days_stuck: days });
                }
            }
        });
        
        const avgSlaDays = slaCount > 0 ? Math.round(slaTotalDays / slaCount) : 12;

        const statusCount = { 'IN FORCE': done.length, DONE: done.length, DISCHARGED: settled.length, 'IN PROGRESS': inProgress.length, 'ON HOLD': hold.length, 'REVIEW BY HOD': apps.filter(a => a.status === 'REVIEW BY HOD').length, DECLINED: declined.length, 'CANCELLED BY BANK': cancelled.length, PENDING: apps.filter(a => a.status === 'PENDING').length, 'PREPARATION DOC BY FINANCE': apps.filter(a => a.status === 'PREPARATION DOC BY FINANCE').length, 'SUBMISSION DOC TO BANK': apps.filter(a => a.status === 'SUBMISSION DOC TO BANK').length };

        const bankCounts = {};
        apps.forEach(a => {
            if (a.bank) bankCounts[a.bank] = (bankCounts[a.bank] || 0) + 1;
        });

        statusCount['REVIEW BY BANK'] = apps.filter(a => a.status === 'REVIEW BY BANK').length;
        const companyTotals = {};
        apps.forEach(a => {
            if (!a.company) return;
            if (!companyTotals[a.company]) companyTotals[a.company] = { requested: 0, approved: 0, done: 0, pending: 0, declined: 0 };
            companyTotals[a.company].requested += this._n(a.total_requested);
            companyTotals[a.company].approved += ['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED'].includes(a.status) ? this._n(a.total_approved) : 0;
            if (['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED'].includes(a.status)) companyTotals[a.company].done++;
            else if (a.status === 'IN PROGRESS' || a.status === 'PENDING' || a.status === 'ON HOLD' || a.status === 'REVIEW BY HOD' || a.status === 'REVIEW BY BOS') companyTotals[a.company].pending++;
            else companyTotals[a.company].declined++;
        });

        let topCompanyRisk = { name: '-', requested: 0, percent: 0 };
        Object.entries(companyTotals).forEach(([name, val]) => {
            const pct = totalRequested > 0 ? Math.round((val.requested / totalRequested) * 100) : 0;
            if (pct > topCompanyRisk.percent) {
                topCompanyRisk = { name, requested: val.requested, percent: pct };
            }
        });

        const declineReasons = {};
        apps.forEach(a => {
            if (a.decline_reason) {
                const reason = a.decline_reason.trim();
                declineReasons[reason] = (declineReasons[reason] || 0) + 1;
            }
        });

        const yearCounts = {};
        apps.forEach(a => {
            if (a.year_application) {
                const y = String(a.year_application);
                yearCounts[y] = (yearCounts[y] || 0) + 1;
            }
        });

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const monthlyCounts = {};
        monthNames.forEach(m => { monthlyCounts[m] = { total: 0, done: 0, declined: 0, requested: 0, approved: 0 }; });

        apps.forEach(a => {
            const d = a.date_doc_sent ? new Date(a.date_doc_sent) : (a.date_updated ? new Date(a.date_updated) : null);
            if (d && !isNaN(d)) {
                const mName = monthNames[d.getMonth()];
                if (monthlyCounts[mName]) {
                    monthlyCounts[mName].total++;
                    monthlyCounts[mName].requested += this._n(a.total_requested);
                    if (['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED'].includes(a.status)) {
                        monthlyCounts[mName].done++;
                        monthlyCounts[mName].approved += this._n(a.total_approved);
                    } else if (['DECLINED', 'DECLINED BY BANK', 'DECLINED BY COMPANY', 'CANCELLED BY BANK'].includes(a.status)) {
                        monthlyCounts[mName].declined++;
                    }
                }
            }
        });

        const facilityCounts = {};
        apps.forEach(a => {
            if (a.type_facility) {
                facilityCounts[a.type_facility] = (facilityCounts[a.type_facility] || 0) + 1;
            }
        });

        return { total, done: done.length, settled: settled.length, cancelled: cancelled.length, inProgress: inProgress.length, declined: declined.length, hold: hold.length, totalRequested, totalApproved, statusCount, bankCounts, companyTotals, declineReasons, yearCounts, monthlyCounts, facilityCounts, avgSlaDays, stuckApps, topCompanyRisk, apps };
    },

    async getBankStats(apps) {
        if (!apps) apps = await this.fetchApplications();
        const banks = await this.fetchBanks();
        const bankStats = {};
        banks.forEach(b => {
            bankStats[b.name] = { bfr_current: b.bfr_current, bfr_previous: b.bfr_previous, requested: 0, approved: 0, count: 0, done: 0, declined: 0, slaDaysTotal: 0, slaCount: 0 };
        });
        const now = new Date();
        apps.forEach(a => {
            if (!a.bank || !bankStats[a.bank]) return;
            bankStats[a.bank].requested += this._n(a.total_requested);
            bankStats[a.bank].approved += ['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED'].includes(a.status) ? this._n(a.total_approved) : 0;
            bankStats[a.bank].count++;
            if (['IN FORCE', 'DONE', 'DISCHARGED', 'SETTLED'].includes(a.status)) bankStats[a.bank].done++;
            else if (a.status === 'DECLINED' || a.status === 'DECLINED BY BANK' || a.status === 'DECLINED BY COMPANY' || a.status === 'CANCELLED BY BANK') bankStats[a.bank].declined++;

            const startDate = a.date_doc_sent ? new Date(a.date_doc_sent) : (a.created_at ? new Date(a.created_at) : null);
            const endDate = a.date_updated ? new Date(a.date_updated) : now;
            if (startDate) {
                const days = Math.max(1, Math.round((endDate - startDate) / (1000 * 60 * 60 * 24)));
                bankStats[a.bank].slaDaysTotal += days;
                bankStats[a.bank].slaCount++;
            }
        });

        Object.keys(bankStats).forEach(name => {
            const b = bankStats[name];
            b.avgSla = b.slaCount > 0 ? Math.round(b.slaDaysTotal / b.slaCount) : 10;
        });

        return { bankStats, banks };
    }
});
