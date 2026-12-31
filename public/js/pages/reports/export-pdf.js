Object.assign(App, {
    async exportReportPdf({ stats, bankEntries, insights, period }) {
        if (typeof html2canvas !== 'function' || typeof jspdf === 'undefined') {
            UI.showToast('PDF libraries not loaded. Refresh and try again.', 'error');
            return;
        }

        const dateFile = new Date().toISOString().slice(0, 10);
        const pages = this.buildReportPdfPages({ stats, bankEntries, insights, period });
        const range = period ? '_' + this.periodLabel(period, '-') : '';
        await this.saveReportPdf(pages, 'FMData_Report' + range + '_' + dateFile + '.pdf');
        UI.showToast('PDF report downloaded', 'success');
    },

    periodLabel(period, separator = ' – ') {
        return period.from === period.to ? String(period.from) : period.from + separator + period.to;
    },

    buildReportPdfPages({ stats, bankEntries, insights, period }) {
        const trend = stats.trend;
        const trendName = trend.byMonth ? 'Monthly' : 'Yearly';
        const trendLabel = this.periodLabel(trend);
        const dateStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        const U = (s) => String(s ?? '').toUpperCase();

        const cell = 'padding:6px 8px;border:1px solid #e2e8f0;font-size:8.5px;vertical-align:top;';
        const cellCenter = cell + 'text-align:center;';
        const cellRight = cell + 'text-align:right;';
        const zebra = (i) => (i % 2 === 0 ? '#ffffff' : '#f8fafc');

        const top5Banks = bankEntries.slice(0, 5);
        const bankRows = top5Banks.map(([name, s], i) => {
            const r = s.count > 0 ? Math.round((s.done / s.count) * 100) : 0;
            const a = s.requested > 0 ? Math.round((s.approved / s.requested) * 100) : 0;
            return `<tr style="background:${zebra(i)}">` +
                `<td style="${cell}font-weight:700">${name}</td>` +
                `<td style="${cellCenter}">${s.count}</td>` +
                `<td style="${cellCenter}color:#15803d;font-weight:700">${s.done}</td>` +
                `<td style="${cellCenter}color:#b91c1c">${s.declined}</td>` +
                `<td style="${cellCenter}">${r}%</td>` +
                `<td style="${cellRight}">${UI.formatCurrency(s.requested)}</td>` +
                `<td style="${cellRight}color:#15803d">${UI.formatCurrency(s.approved)}</td>` +
                `<td style="${cellRight}font-weight:700">${a}%</td>` +
                `</tr>`;
        }).join('');

        const monthlyRows = Object.entries(trend.counts || {}).map(([m, d], i) => {
            const r = d.requested > 0 ? Math.round((d.approved / d.requested) * 100) : 0;
            return `<tr style="background:${zebra(i)}">` +
                `<td style="${cell}font-weight:700">${m}</td>` +
                `<td style="${cellCenter}">${d.total}</td>` +
                `<td style="${cellCenter}color:#15803d">${d.done}</td>` +
                `<td style="${cellCenter}color:#b91c1c">${d.declined}</td>` +
                `<td style="${cellRight}">${UI.formatCurrency(d.requested)}</td>` +
                `<td style="${cellRight}color:#15803d">${UI.formatCurrency(d.approved)}</td>` +
                `<td style="${cellRight}font-weight:700">${r}%</td>` +
                `</tr>`;
        }).join('');

        const collMap = {};
        stats.apps.forEach(a => { const c = a.collateral || 'None'; collMap[c] = (collMap[c] || 0) + 1; });
        const collRows = Object.entries(collMap).sort((a, b) => b[1] - a[1]).map(([n, c], i) =>
            `<tr style="background:${zebra(i)}"><td style="${cell}font-weight:700">${n}</td><td style="${cellCenter}">${c}</td></tr>`
        ).join('');

        const insightRows = insights.map((ins, i) =>
            `<tr style="background:${zebra(i)}">` +
            `<td style="${cellCenter}font-weight:800;color:#64748b">0${i + 1}</td>` +
            `<td style="${cell}font-weight:700">${ins.title}</td>` +
            `<td style="${cellCenter}font-weight:800;color:#2563eb">${ins.value}</td>` +
            `<td style="${cell}color:#334155">${ins.reason}</td>` +
            `</tr>`).join('');

        const insightAppRows = insights.flatMap((ins) =>
            (ins.apps || []).map(a => ({ ins, a }))
        );
        const appRowsHtml = (rows) => rows.map(({ ins, a }, i) =>
            `<tr style="background:${zebra(i)}">` +
            `<td style="${cellCenter}font-weight:700;color:#64748b">${ins.tag}</td>` +
            `<td style="${cell}font-weight:700">${U(a.company || '-')}</td>` +
            `<td style="${cell}">${U(a.name_facility || a.type_facility || '-')}</td>` +
            `<td style="${cellCenter}">${U(a.status || '-')}</td>` +
            `<td style="${cell}color:#334155">${U(a._note || '-')}</td>` +
            `<td style="${cellRight}">${UI.formatCurrency(a.total_requested)}</td>` +
            `</tr>`).join('') ||
            `<tr><td style="${cellCenter}color:#64748b" colspan="6">No applications recorded</td></tr>`;

        const appRowsCapped = insightAppRows.slice(0, 40);
        const appChunks = [];
        for (let i = 0; i < appRowsCapped.length; i += 20) appChunks.push(appRowsCapped.slice(i, i + 20));
        if (appChunks.length === 0) appChunks.push([]);
        const appOverflow = insightAppRows.length > 40
            ? '<div style="font-size:8px;color:#64748b;margin:-10px 0 12px">Showing first 40 of ' + insightAppRows.length + ' applications.</div>'
            : '';

        const declineDetailRows = Object.entries(stats.declineReasons || {}).sort((a, b) => b[1] - a[1])
            .map(([reason, count], i) => `<tr style="background:${zebra(i)}"><td style="${cell}">${reason}</td><td style="${cellCenter}font-weight:700">${count}</td></tr>`).join('')
            || `<tr><td style="${cellCenter}color:#64748b" colspan="2">No decline reason recorded</td></tr>`;

        const th = 'padding:6px 8px;border:1px solid #cbd5e1;font-size:8px;font-weight:700;color:#334155;background:#f1f5f9;letter-spacing:.03em;';
        const thCenter = th + 'text-align:center;';
        const thRight = th + 'text-align:right;';
        const sectionTitle = (t) => '<div style="font-size:10px;font-weight:800;letter-spacing:.05em;margin:0 0 6px;color:#0f172a">' + t + '</div>';
        const tableWrap = (html) => '<table style="width:100%;border-collapse:collapse;margin-bottom:16px">' + html + '</table>';

        const metricCards = '<table style="width:100%;border-collapse:collapse;margin-bottom:18px"><tr>' + [
            ['Total Applications', stats.total, '#0f172a'],
            ['In Progress', stats.inProgress, '#0f172a'],
            ['Total Approved', UI.formatCurrency(stats.totalApproved), '#15803d'],
            ['Total Requested', UI.formatCurrency(stats.totalRequested), '#0f172a']
        ].map(([label, value, color]) =>
            '<td style="width:25%;padding:12px 14px;border:1px solid #e2e8f0;background:#f8fafc">' +
            '<div style="font-size:8px;font-weight:700;color:#64748b;letter-spacing:.06em">' + label + '</div>' +
            '<div style="font-size:18px;font-weight:800;margin-top:4px;color:' + color + '">' + value + '</div>' +
            '</td>'
        ).join('') + '</tr></table>';

        const buildPage = (spec, pageNo, totalPages) => `
            <div style="width:760px;box-sizing:border-box;min-height:1075px;padding:30px 34px;display:flex;flex-direction:column;background:#fff;font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:10px;line-height:1.45;text-transform:uppercase">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:12px;border-bottom:2px solid #0f172a;margin-bottom:18px">
                    <div>
                        <div style="font-size:20px;font-weight:800;letter-spacing:-.02em">FM DATA</div>
                        <div style="font-size:9px;font-weight:700;color:#2563eb;letter-spacing:.08em;margin-top:3px">Board-Ready Executive Summary</div>
                    </div>
                    <div style="text-align:right;font-size:9px;color:#475569;line-height:1.6">
                        <div><span style="color:#94a3b8">Date</span> <b>${dateStr}</b></div>
                        ${period ? `<div><span style="color:#94a3b8">Period</span> <b>${this.periodLabel(period)}</b></div>` : ''}
                        <div><span style="color:#94a3b8">Classification</span> <b>Board Confidential</b></div>
                    </div>
                </div>
                <div style="flex:1 1 auto">
                    <div style="font-size:14px;font-weight:800;letter-spacing:.02em">${spec.title}</div>
                    ${spec.subtitle ? `<div style="font-size:9px;color:#64748b;margin:3px 0 14px">${spec.subtitle}</div>` : '<div style="height:14px"></div>'}
                    ${spec.body}
                </div>
                <div style="padding-top:9px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;font-size:8px;color:#94a3b8;letter-spacing:.05em">
                    <span>FM Data — Board Report</span>
                    <span>Page ${pageNo} of ${totalPages}</span>
                </div>
            </div>`;

        const specs = [];
        specs.push({
            title: 'Executive Summary',
            subtitle: 'Portfolio overview, key factors and highlighted issues',
            body: metricCards + sectionTitle('Key Factors & Highlighted Issues') +
                tableWrap('<thead><tr>' +
                    '<th style="' + thCenter + 'width:34px">#</th>' +
                    '<th style="' + th + 'width:150px">Factor / Issue</th>' +
                    '<th style="' + thCenter + 'width:96px">Observation</th>' +
                    '<th style="' + th + '">Reason</th>' +
                    '</tr></thead><tbody>' + insightRows + '</tbody>')
        });

        appChunks.forEach((chunk, idx) => {
            specs.push({
                title: 'Applications Involved by Factor / Issue',
                subtitle: idx === 0
                    ? 'Applications contributing to each highlighted factor, issue or reason'
                    : 'Continued',
                body: tableWrap('<thead><tr>' +
                    '<th style="' + thCenter + 'width:54px">Factor</th>' +
                    '<th style="' + th + '">Company</th>' +
                    '<th style="' + th + '">Facility</th>' +
                    '<th style="' + thCenter + 'width:84px">Status</th>' +
                    '<th style="' + th + '">Reason / Note</th>' +
                    '<th style="' + thRight + 'width:74px">Requested</th>' +
                    '</tr></thead><tbody>' + appRowsHtml(chunk) + '</tbody>') +
                    (idx === appChunks.length - 1 ? appOverflow : '')
            });
        });

        specs.push({
            title: 'Partner Bank Performance & Collateral',
            subtitle: 'Top partner bank performance and collateral distribution',
            body: sectionTitle('Top Partner Bank Performance Ranking') +
                tableWrap('<thead><tr>' +
                    '<th style="' + th + '">Bank</th>' +
                    '<th style="' + thCenter + '">Apps</th>' +
                    '<th style="' + thCenter + '">Done</th>' +
                    '<th style="' + thCenter + '">Declined</th>' +
                    '<th style="' + thCenter + '">Success</th>' +
                    '<th style="' + thRight + '">Requested</th>' +
                    '<th style="' + thRight + '">Approved</th>' +
                    '<th style="' + thRight + '">Approval %</th>' +
                    '</tr></thead><tbody>' + bankRows + '</tbody>') +
                sectionTitle('Collateral Distribution') +
                tableWrap('<thead><tr>' +
                    '<th style="' + th + '">Collateral Type</th>' +
                    '<th style="' + thCenter + 'width:100px">Applications</th>' +
                    '</tr></thead><tbody>' + collRows + '</tbody>')
        });

        specs.push({
            title: trendName + ' Trajectory & Decline Analysis',
            subtitle: trendName + ' performance trend for ' + trendLabel + ' and decline reasons breakdown',
            body: sectionTitle(trendName + ' Performance Trajectory ' + trendLabel) +
                tableWrap('<thead><tr>' +
                    '<th style="' + th + '">' + (trend.byMonth ? 'Month' : 'Year') + '</th>' +
                    '<th style="' + thCenter + '">Apps</th>' +
                    '<th style="' + thCenter + '">Done</th>' +
                    '<th style="' + thCenter + '">Declined</th>' +
                    '<th style="' + thRight + '">Requested (RM)</th>' +
                    '<th style="' + thRight + '">Approved (RM)</th>' +
                    '<th style="' + thRight + '">Approval %</th>' +
                    '</tr></thead><tbody>' + monthlyRows + '</tbody>') +
                sectionTitle('Decline Reasons Breakdown') +
                tableWrap('<thead><tr>' +
                    '<th style="' + th + '">Reason</th>' +
                    '<th style="' + thCenter + 'width:80px">Count</th>' +
                    '</tr></thead><tbody>' + declineDetailRows + '</tbody>')
        });

        return specs.map((spec, i) => buildPage(spec, i + 1, specs.length));
    },

    async saveReportPdf(pages, fileName) {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfW = pdf.internal.pageSize.getWidth();
        const pdfH = pdf.internal.pageSize.getHeight();
        const margin = 8;
        const contentW = pdfW - margin * 2;
        const contentH = pdfH - margin * 2;

        for (let i = 0; i < pages.length; i++) {
            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'position:fixed;left:0;top:0;background:#fff;z-index:9999';
            wrapper.innerHTML = pages[i];
            document.body.appendChild(wrapper);
            await new Promise(r => setTimeout(r, 120));
            const canvas = await html2canvas(wrapper.firstElementChild, { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' });
            document.body.removeChild(wrapper);
            if (i > 0) pdf.addPage();
            const scale = Math.min(contentW / canvas.width, contentH / canvas.height);
            const drawW = canvas.width * scale;
            const drawH = canvas.height * scale;
            const y = margin + (contentH - drawH) / 2;
            pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (pdfW - drawW) / 2, y, drawW, drawH);
        }

        pdf.save(fileName);
    }
});
