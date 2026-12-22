Object.assign(App, {
    buildReportInsights(stats) {
        const holdStatuses = ['ON HOLD', 'PENDING', 'REVIEW BY HOD', 'REVIEW BY BOS'];
        const insights = [];

        const declineEntries = Object.entries(stats.declineReasons || {}).sort((a, b) => b[1] - a[1]);
        const declineTotal = declineEntries.reduce((s, [, c]) => s + c, 0);
        const declinedApps = (stats.apps || [])
            .filter(a => ['DECLINED', 'DECLINED BY BANK', 'DECLINED BY COMPANY'].includes(a.status) ||
                (a.decline_reason && a.decline_reason.trim()))
            .map(a => ({ ...a, _note: a.decline_reason || a.cancel_reason || 'No reason recorded' }))
            .sort((a, b) => String(a.company || '').localeCompare(String(b.company || '')));
        insights.push({
            tag: 'Factor 01',
            title: 'Declined Applications',
            value: declineTotal > 0 ? `${declineTotal} Declined` : 'No Declines',
            reason: declineEntries.length
                ? declineEntries.map(([r, c]) => `${r} (${c})`).join(' · ')
                : 'No decline reason recorded',
            apps: declinedApps
        });

        const holdMap = {};
        const holdApps = [];
        (stats.apps || []).forEach(a => {
            if (holdStatuses.includes(a.status)) {
                const r = (a.hold_reason || 'No reason stated').trim();
                holdMap[r] = (holdMap[r] || 0) + 1;
                holdApps.push({ ...a, _note: r });
            }
        });
        holdApps.sort((a, b) => String(a.company || '').localeCompare(String(b.company || '')));
        const holdEntries = Object.entries(holdMap).sort((a, b) => b[1] - a[1]);
        const holdTotal = holdEntries.reduce((s, [, c]) => s + c, 0);
        insights.push({
            tag: 'Factor 02',
            title: 'On-Hold & Pending',
            value: holdTotal > 0 ? `${holdTotal} On Hold` : 'None On Hold',
            reason: holdEntries.length
                ? holdEntries.map(([r, c]) => `${r} (${c})`).join(' · ')
                : 'No hold reason recorded',
            apps: holdApps
        });

        const stuck = [...(stats.stuckApps || [])].sort((a, b) => b.days_stuck - a.days_stuck);
        const topStuck = stuck[0];
        const stuckApps = stuck.map(a => ({
            ...a,
            _note: `${a.days_stuck} days — ${a.hold_reason || a.decline_reason || a.app_details || a.status || 'No reason stated'}`
        }));
        insights.push({
            tag: 'Factor 03',
            title: 'Stuck Over 14 Days',
            value: stuck.length > 0 ? `${stuck.length} Stuck` : 'No Bottleneck',
            reason: topStuck
                ? `${topStuck.company || '-'} — ${topStuck.days_stuck} days — ${topStuck.hold_reason || topStuck.decline_reason || topStuck.app_details || topStuck.status || 'No reason stated'}`
                : 'No application in progress for more than 14 days',
            apps: stuckApps
        });

        const risk = stats.topCompanyRisk || { name: '-', percent: 0, requested: 0 };
        const riskApps = risk.name && risk.name !== '-'
            ? (stats.apps || [])
                .filter(a => a.company === risk.name)
                .map(a => ({ ...a, _note: `${risk.percent}% of portfolio exposure` }))
                .sort((a, b) => (Number(b.total_requested) || 0) - (Number(a.total_requested) || 0))
            : [];
        insights.push({
            tag: 'Factor 04',
            title: 'Concentration Risk',
            value: risk.percent ? `${risk.percent}% Exposure` : 'Low',
            reason: risk.percent >= 30
                ? `Single-client exposure above 30% threshold — ${risk.name} (${UI.formatCurrency(risk.requested)})`
                : (risk.name && risk.name !== '-' ? `Largest client exposure — ${risk.name} (${risk.percent}%)` : 'No dominant client exposure'),
            apps: riskApps
        });

        return insights;
    }
});
