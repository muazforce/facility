Object.assign(App, {
    async renderDashboard(el, isCurrent) {
        clearAnimIntervals();
        const stats = await DB.getDashboardStats();
        if (isCurrent && !isCurrent()) return;

        const total = stats.total || 0;
        const done = stats.done || 0;
        const inProgress = stats.inProgress || 0;
        const hold = stats.statusCount?.['ON HOLD'] || 0;
        const declined = stats.declined || 0;
        const pending = stats.statusCount?.['PENDING'] || 0;

        const donePct = total > 0 ? ((done / total) * 100).toFixed(1) : '0.0';
        const inProgressPct = total > 0 ? ((inProgress / total) * 100).toFixed(1) : '0.0';
        const holdPct = total > 0 ? ((hold / total) * 100).toFixed(1) : '0.0';
        const declinedPct = total > 0 ? ((declined / total) * 100).toFixed(1) : '0.0';
        const pendingPct = total > 0 ? ((pending / total) * 100).toFixed(1) : '0.0';

        const approvedPercent = stats.totalRequested > 0 
            ? Math.round((stats.totalApproved / stats.totalRequested) * 100) 
            : (total > 0 ? Math.round((done / total) * 100) : 0);
        const unapprovedAmount = Math.max(0, stats.totalRequested - stats.totalApproved);

        const showInsightAlert = declined > done;

        const bankEntries = Object.entries(stats.bankCounts || {}).sort((a, b) => b[1] - a[1]);
        let isBanksExpanded = false;
        const topBanks = bankEntries.slice(0, 4);
        const remainingBanksCount = Math.max(0, bankEntries.length - 4);
        const maxBankCount = bankEntries.length > 0 ? bankEntries[0][1] : 1;

        const companyEntries = Object.entries(stats.companyTotals || {})
            .map(([name, val]) => ({ name, requested: val.requested || 0, approved: val.approved || 0 }))
            .sort((a, b) => b.requested - a.requested)
            .slice(0, 3);

        const declineEntries = Object.entries(stats.declineReasons || {})
            .sort((a, b) => b[1] - a[1]);
        const maxDeclineCount = declineEntries.length > 0 ? declineEntries[0][1] : 1;

        el.innerHTML = `
            ${showInsightAlert ? `
            <div class="insight-alert-banner">
                <div class="insight-alert-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
                <div class="insight-alert-content">
                    <div class="insight-alert-title">Decline rate exceeds completion rate</div>
                    <div class="insight-alert-desc">
                        ${declinedPct}% of applications were declined against ${donePct}% done. Approval rate sits at ${approvedPercent}%, leaving ${UI.formatCurrency(unapprovedAmount)} in requested financing unapproved.
                    </div>
                </div>
            </div>
            ` : ''}

            <div class="pipeline-card">
                <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 20px 4px 20px">
                    <span class="pipeline-card-title" style="padding:0">Pipeline</span>
                </div>
                <div class="pipeline-grid">
                    <div class="pipeline-item" data-drill="">
                        <div class="pipeline-label">Total applications</div>
                        <div class="pipeline-val" id="kpi-total">0</div>
                    </div>
                    <div class="pipeline-item" data-drill="group:inforce">
                        <div class="pipeline-label">In force</div>
                        <div class="pipeline-val done" id="kpi-done">0</div>
                    </div>
                    <div class="pipeline-item" data-drill="group:progress">
                        <div class="pipeline-label">In progress</div>
                        <div class="pipeline-val progress" id="kpi-progress">0</div>
                    </div>
                    <div class="pipeline-item ${showInsightAlert ? 'active-declined' : ''}" data-drill="group:declined">
                        <div class="pipeline-label">Declined ↗</div>
                        <div class="pipeline-val declined" id="kpi-declined">0</div>
                    </div>
                </div>
            </div>

            <div class="funding-section">
                <div class="funding-section-title">Funding and approval</div>
                <div class="funding-card">
                    <div class="funding-gauge-col">
                        <div class="funding-gauge-wrap">
                            <svg class="funding-gauge-svg" viewBox="0 0 100 100">
                                <circle class="funding-gauge-bg" cx="50" cy="50" r="38" />
                                <circle class="funding-gauge-fill" id="funding-gauge-circle" cx="50" cy="50" r="38" />
                            </svg>
                            <div class="funding-gauge-center">
                                <div class="funding-gauge-percent" id="funding-gauge-percent">0%</div>
                                <div class="funding-gauge-sub">approved</div>
                            </div>
                        </div>
                    </div>
                    <div class="funding-bars-col">
                        <div class="funding-bar-group">
                            <div class="funding-bar-meta">
                                <span class="funding-bar-label">Requested</span>
                                <span class="funding-bar-val mono" id="kpi-requested">RM 0</span>
                            </div>
                            <div class="funding-bar-track">
                                <div class="funding-bar-fill requested-fill"></div>
                            </div>
                        </div>
                        <div class="funding-bar-group">
                            <div class="funding-bar-meta">
                                <span class="funding-bar-label">Approved</span>
                                <span class="funding-bar-val mono" id="kpi-approved">RM 0</span>
                            </div>
                            <div class="funding-bar-track">
                                <div class="funding-bar-fill approved-fill" id="funding-bar-approved-fill"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="grid-2" style="margin-bottom:24px">
                <div class="card">
                    <div class="card-header"><div class="card-header-title">Application status</div></div>
                    <div class="card-body"><div class="chart-container" id="chart-status-donut"></div></div>
                </div>
                <div class="card">
                    <div class="card-header"><div class="card-header-title">Application status distribution</div></div>
                    <div class="card-body">
                        <div class="segmented-bar-container">
                            <div class="segmented-bar">
                                <div class="segmented-part done" style="width:${donePct}%"></div>
                                <div class="segmented-part progress" style="width:${inProgressPct}%"></div>
                                <div class="segmented-part hold" style="width:${holdPct}%"></div>
                                <div class="segmented-part declined" style="width:${declinedPct}%"></div>
                                <div class="segmented-part pending" style="width:${pendingPct}%"></div>
                            </div>
                            <div class="legend-grid">
                                <div class="legend-item" data-drill="group:inforce">
                                    <div class="legend-head"><span class="legend-dot done"></span>In force</div>
                                    <div class="legend-pct">${donePct}%</div>
                                </div>
                                <div class="legend-item" data-drill="group:progress">
                                    <div class="legend-head"><span class="legend-dot progress"></span>In progress</div>
                                    <div class="legend-pct">${inProgressPct}%</div>
                                </div>
                                <div class="legend-item" data-drill="group:hold">
                                    <div class="legend-head"><span class="legend-dot hold"></span>Hold</div>
                                    <div class="legend-pct">${holdPct}%</div>
                                </div>
                                <div class="legend-item" data-drill="group:declined">
                                    <div class="legend-head"><span class="legend-dot declined"></span>Declined</div>
                                    <div class="legend-pct">${declinedPct}%</div>
                                </div>
                                <div class="legend-item" data-drill="group:pending">
                                    <div class="legend-head"><span class="legend-dot pending"></span>Pending</div>
                                    <div class="legend-pct">${pendingPct}%</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" style="margin-bottom:24px">
                <div class="card-header"><div class="card-header-title">Applications by partner bank</div></div>
                <div class="card-body">
                    <div class="custom-bar-list" id="bank-bars-container">
                        ${topBanks.map(([name, count]) => {
                            const pct = Math.round((count / maxBankCount) * 100);
                            return `
                            <div class="bank-bar-row" data-drill="bank:${encodeURIComponent(name)}">
                                <div class="bank-bar-name">${name}</div>
                                <div class="bank-bar-track"><div class="bank-bar-fill" style="width:${pct}%"></div></div>
                                <div class="bank-bar-count">${count}</div>
                            </div>`;
                        }).join('')}
                    </div>
                    ${remainingBanksCount > 0 ? `
                        <button class="expand-banks-btn" id="btn-expand-banks">Show ${remainingBanksCount} more banks</button>
                    ` : ''}
                </div>
            </div>

            <div class="card" style="margin-bottom:24px">
                <div class="card-header">
                    <div class="card-header-title">Top companies — requested vs approved</div>
                    <div style="display:flex;gap:14px;font-size:12px;color:var(--text-3)">
                        <span style="display:flex;align-items:center;gap:4px"><span style="width:8px;height:8px;background:#cbd5e1;border-radius:50%"></span>Requested</span>
                        <span style="display:flex;align-items:center;gap:4px"><span style="width:8px;height:8px;background:#0f172a;border-radius:50%"></span>Approved</span>
                    </div>
                </div>
                <div class="card-body">
                    <div class="custom-bar-list">
                        ${companyEntries.map(c => {
                            const appPct = c.requested > 0 ? Math.min(100, Math.round((c.approved / c.requested) * 100)) : 0;
                            return `
                            <div class="company-bar-row" data-drill="company:${encodeURIComponent(c.name)}">
                                <div class="company-bar-name">${c.name}</div>
                                <div class="funding-bar-track">
                                    <div class="funding-bar-fill approved-fill" style="width:${appPct}%"></div>
                                </div>
                                <div class="company-bar-meta">
                                    <span>${UI.formatCurrency(c.requested)}</span>
                                    <span>${UI.formatCurrency(c.approved)}</span>
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>
            </div>

            <div class="card" style="margin-bottom:24px">
                <div class="card-header"><div class="card-header-title">Decline reasons</div></div>
                <div class="card-body">
                    <div class="custom-bar-list">
                        ${declineEntries.map(([reason, count]) => {
                            const pct = Math.round((count / maxDeclineCount) * 100);
                            return `
                            <div class="decline-bar-row">
                                <div class="decline-bar-label">${reason}</div>
                                <div class="bank-bar-track"><div class="decline-bar-fill" style="width:${pct}%"></div></div>
                                <div class="bank-bar-count">${count}</div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div class="card-header-title" style="color:var(--text-3);font-size:13px">Recent applications</div>
                    <a href="#applications" style="font-size:13px;font-weight:600;color:var(--accent);text-decoration:none">View all &rarr;</a>
                </div>
                <div class="card-body" id="recent-apps-table"></div>
            </div>`;

        animateCounter('kpi-total', stats.total);
        animateCounter('kpi-done', stats.done);
        animateCounter('kpi-progress', stats.inProgress);
        animateCounter('kpi-declined', stats.declined);
        animateCounterValue('kpi-requested', stats.totalRequested);
        animateCounterValue('kpi-approved', stats.totalApproved);

        const statusDist = {};
        (stats.apps || []).forEach(a => {
            const s = a.status || 'UNKNOWN';
            statusDist[s] = (statusDist[s] || 0) + 1;
        });
        Charts.donutStatus('chart-status-donut', statusDist, (p) => {
            if (p && p.name) window.location.hash = 'applications|status:' + encodeURIComponent(p.name);
        });

        const clampedPercent = Math.min(100, Math.max(0, approvedPercent));
        animatePercentage('funding-gauge-percent', clampedPercent);

        const circleEl = document.getElementById('funding-gauge-circle');
        if (circleEl) {
            const circumference = 2 * Math.PI * 38;
            circleEl.style.strokeDasharray = `${circumference}`;
            circleEl.style.strokeDashoffset = `${circumference}`;
            setTimeout(() => {
                const offset = circumference - (circumference * clampedPercent / 100);
                circleEl.style.strokeDashoffset = `${offset}`;
            }, 50);
        }

        const barFillEl = document.getElementById('funding-bar-approved-fill');
        if (barFillEl) {
            setTimeout(() => {
                barFillEl.style.width = `${clampedPercent}%`;
            }, 50);
        }

        document.getElementById('btn-expand-banks')?.addEventListener('click', (e) => {
            isBanksExpanded = !isBanksExpanded;
            const displayBanks = isBanksExpanded ? bankEntries : topBanks;
            const container = document.getElementById('bank-bars-container');
            if (container) {
                container.innerHTML = displayBanks.map(([name, count]) => {
                    const pct = Math.round((count / maxBankCount) * 100);
                    return `
                    <div class="bank-bar-row" data-drill="bank:${encodeURIComponent(name)}">
                        <div class="bank-bar-name">${name}</div>
                        <div class="bank-bar-track"><div class="bank-bar-fill" style="width:${pct}%"></div></div>
                        <div class="bank-bar-count">${count}</div>
                    </div>`;
                }).join('');
            }
            e.target.textContent = isBanksExpanded ? 'Show less' : `Show ${remainingBanksCount} more banks`;
        });

        el.onclick = (e) => {
            const node = e.target.closest('[data-drill]');
            if (!node) return;
            const drill = node.getAttribute('data-drill');
            window.location.hash = drill ? 'applications|' + drill : 'applications';
        };

        const recent = stats.apps.slice(0, 5);
        const table = UI.renderTable(recent,
            [
                { label: 'Company', render: (v, r) => `<strong style="color:var(--text-1)">${r.company || '-'}</strong>` },
                { label: 'Bank', render: (v, r) => r.bank || '-' },
                { label: 'Facility', render: (v, r) => r.type_facility || '-' },
                { label: 'Requested', render: (v, r) => UI.formatCurrency(r.total_requested) },
                { label: 'Status', render: (v, r) => UI.statusBadge(r.status) },
                { label: 'Progress', render: (v, r) => `${r.progress || 0}%` }
            ]
        );
        document.getElementById('recent-apps-table').appendChild(table);
    },

    async applyChartVisibility() {
        const charts = await DB.fetchChartVisibility();
        charts.forEach(c => {
            if (!c.is_visible) {
                const el = document.getElementById(c.chart_key);
                if (el) {
                    const card = el.closest('.card');
                    if (card) card.style.display = 'none';
                }
            }
        });
        document.querySelectorAll('.grid-2').forEach(grid => {
            const visible = grid.querySelectorAll('.card:not([style*="display: none"])');
            if (visible.length === 0) {
                grid.style.display = 'none';
            } else if (visible.length === 1) {
                grid.style.gridTemplateColumns = '1fr';
            }
        });
    }
});
