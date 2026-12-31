Object.assign(App, {
    async renderReports(el) {
        const stats = await DB.getDashboardStats();
        const { bankStats } = await DB.getBankStats(stats.apps);
        const stuckCount = stats.stuckApps ? stats.stuckApps.length : 0;
        const hasRiskConcentration = stats.topCompanyRisk && stats.topCompanyRisk.percent > 30;
        const currentYear = new Date().getFullYear();
        const appYears = stats.apps.map(a => DB.applicationYear(a)).filter(Boolean);
        const firstYear = Math.min(currentYear, ...appYears);
        const lastYear = Math.max(currentYear, ...appYears);
        const yearOptions = selected => Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i)
            .map(y => `<option value="${y}"${y === selected ? ' selected' : ''}>${y}</option>`).join('');

        el.innerHTML = `
            <div class="report-wrap">
            <div class="module-header-bar">
                <div class="module-title-wrap">
                    <h2>Reports & Executive Analytics</h2>
                    <p>Portfolio exposure, bank rankings & board-ready reporting</p>
                </div>
                <div class="summary-pills-bar report-export-bar">
                    <div class="report-period" role="group" aria-label="Export period">
                        <span class="report-period-title">Export period${UI.helpTip('Choose which application years to include in the PDF and CSV. Pick the same year in both boxes for a single year.')}</span>
                        <label>From <select id="report-from">${yearOptions(firstYear)}</select></label>
                        <label>To <select id="report-to">${yearOptions(currentYear)}</select></label>
                    </div>
                    <button class="btn-secondary" id="btn-export-pdf">${this.icons['file-text']} Export Board-Ready PDF</button>
                    <button class="btn-primary" id="btn-export-csv">${this.icons['file-text']} Export CSV</button>
                </div>
            </div>

            ${stuckCount > 0 ? `
            <div class="insight-alert-banner" style="background:#fffbeb;border-color:#fde68a;margin-bottom:16px">
                <div class="insight-alert-icon" style="color:#d97706">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
                <div class="insight-alert-content">
                    <div class="insight-alert-title" style="color:#92400e">Attention: ${stuckCount} Applications Stuck Over 14 Days</div>
                    <div class="insight-alert-desc" style="color:#78350f">
                        There are ${stuckCount} financing applications under active processing for over 14 days without decision updates.
                    </div>
                </div>
            </div>
            ` : ''}

            ${hasRiskConcentration ? `
            <div class="insight-alert-banner" style="margin-bottom:20px">
                <div class="insight-alert-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                </div>
                <div class="insight-alert-content">
                    <div class="insight-alert-title">Portfolio Concentration Risk (>30% Exposure)</div>
                    <div class="insight-alert-desc">
                        <strong>${stats.topCompanyRisk.name}</strong> holds <strong>${stats.topCompanyRisk.percent}%</strong> (${UI.formatCurrency(stats.topCompanyRisk.requested)}) of total requested financing portfolio exposure.
                    </div>
                </div>
            </div>
            ` : ''}

            <div class="grid-2" style="margin-bottom:24px">
                <div class="card"><div class="card-header"><div class="card-header-title">Applications Trend by Year</div></div><div class="card-body"><div class="chart-container" id="chart-year"></div></div></div>
                <div class="card"><div class="card-header"><div class="card-header-title">Facility Type Distribution</div></div><div class="card-body"><div class="chart-container" id="chart-facility"></div></div></div>
            </div>

            <div class="card" style="margin-bottom:24px">
                <div class="card-header"><div class="card-header-title">Collateral Distribution</div></div>
                <div class="card-body">
                    <div class="custom-bar-list" id="collateral-report-bars">
                        ${(() => {
                            const collCounts = {};
                            stats.apps.forEach(a => {
                                const c = a.collateral || 'No collateral';
                                collCounts[c] = (collCounts[c] || 0) + 1;
                            });
                            const sorted = Object.entries(collCounts).sort((a, b) => b[1] - a[1]);
                            const maxCount = sorted.length > 0 ? sorted[0][1] : 1;
                            return sorted.map(([name, count]) => {
                                const pct = Math.round((count / maxCount) * 100);
                                return `
                                <div class="bank-bar-row">
                                    <div class="bank-bar-name" style="font-size:12px">${name}</div>
                                    <div class="bank-bar-track"><div class="bank-bar-fill" style="width:${pct}%;background:var(--primary)"></div></div>
                                    <div class="bank-bar-count">${count}</div>
                                </div>`;
                            }).join('');
                        })()}
                    </div>
                </div>
            </div>

            <div class="card" style="margin-bottom:24px">
                <div class="card-header"><div class="card-header-title">Bank Performance Ranking</div></div>
                <div class="card-body" id="bank-summary-table"></div>
            </div>

            ${stuckCount > 0 ? `
            <div class="card">
                <div class="card-header">
                    <div class="card-header-title" style="color:var(--amber)">Bottleneck Applications (>14 Days Stuck)</div>
                </div>
                <div class="card-body" id="stuck-apps-table"></div>
            </div>
            ` : ''}
            </div>`;

        Charts.barYearTrend('chart-year', stats.yearCounts);
        Charts.donutFacility('chart-facility', stats.facilityCounts, (p) => {
            if (p && p.name) window.location.hash = 'applications|facility:' + encodeURIComponent(p.name);
        });

        const entries = Object.entries(bankStats || {}).filter(([, v]) => v.count > 0).sort((a, b) => b[1].requested - a[1].requested);
        const container = document.getElementById('bank-summary-table');
        const table = UI.renderTable(entries.map(([name, s]) => ({ name, ...s })),
            [
                { label: 'Bank Name', render: (v, r) => `<strong style="color:var(--text-1)">${r.name}</strong>` },
                { label: 'Apps', render: (v, r) => `<span style="font-family:var(--font-mono)">${r.count}</span>` },
                { label: 'Done', render: (v, r) => `<span style="font-family:var(--font-mono);color:var(--green)">${r.done}</span>` },
                { label: 'Declined', render: (v, r) => `<span style="font-family:var(--font-mono);color:var(--red)">${r.declined}</span>` },
                { label: 'Success Rate', render: (v, r) => {
                    const rate = r.count > 0 ? Math.round((r.done / r.count) * 100) : 0;
                    return `<span class="badge ${rate >= 50 ? 'done' : 'progress'}">${rate}%</span>`;
                }},
                { label: 'Total Requested', render: (v, r) => UI.formatCurrency(r.requested) },
                { label: 'Total Approved', render: (v, r) => `<span style="color:var(--green);font-weight:600">${UI.formatCurrency(r.approved)}</span>` },
                { label: 'Approval Rate', render: (v, r) => {
                    const rate = r.requested > 0 ? Math.round((r.approved / r.requested) * 100) : 0;
                    return `<span style="font-family:var(--font-mono);font-weight:600">${rate}%</span>`;
                }}
            ]
        );
        container.appendChild(table);

        if (stuckCount > 0 && document.getElementById('stuck-apps-table')) {
            const stuckTable = UI.renderTable(stats.stuckApps, [
                { label: 'Company', render: (v, r) => `<strong style="color:var(--text-1)">${r.company || '-'}</strong>` },
                { label: 'Bank', render: (v, r) => r.bank || '-' },
                { label: 'Facility', render: (v, r) => r.name_facility || r.type_facility || '-' },
                { label: 'Status', render: (v, r) => UI.statusBadge(r.status) },
                { label: 'Days Stuck', render: (v, r) => `<span class="badge hold">${r.days_stuck} days</span>` },
                { label: 'Requested', render: (v, r) => UI.formatCurrency(r.total_requested) }
            ]);
            document.getElementById('stuck-apps-table').appendChild(stuckTable);
        }

        const selectedPeriod = () => {
            const a = Number(document.getElementById('report-from').value);
            const b = Number(document.getElementById('report-to').value);
            return { from: Math.min(a, b), to: Math.max(a, b) };
        };

        document.getElementById('btn-export-pdf').addEventListener('click', async () => {
            const btn = document.getElementById('btn-export-pdf');
            const period = selectedPeriod();
            const periodApps = DB.filterApplicationsByYear(stats.apps, period);
            if (!periodApps.length) {
                UI.showToast('No applications in the selected period.', 'error');
                return;
            }
            const origHtml = btn.innerHTML;
            btn.disabled = true;
            btn.textContent = 'Generating PDF...';
            try {
                const periodStats = await DB.getDashboardStats(periodApps, period);
                const { bankStats: periodBanks } = await DB.getBankStats(periodApps);
                const periodEntries = Object.entries(periodBanks || {}).filter(([, v]) => v.count > 0).sort((a, b) => b[1].requested - a[1].requested);
                await this.exportReportPdf({ stats: periodStats, bankEntries: periodEntries, insights: this.buildReportInsights(periodStats), period });
            } catch (err) {
                UI.showToast('PDF error: ' + UI.errorMessage(err), 'error');
            }
            btn.disabled = false;
            btn.innerHTML = origHtml;
        });

        document.getElementById('btn-export-csv').addEventListener('click', () => this.exportApplicationsCsv(selectedPeriod()));
    }
});
