const { playAudit } = require('playwright-lighthouse');
const path = require('path');
const fs = require('fs');

const REPORTS_DIR = path.join(__dirname, 'lighthouse-reports');

async function runLighthouseAudit(page, pageName, thresholds = {}) {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }

  const defaultThresholds = {
    performance: 50,
    accessibility: 80,
    'best-practices': 80,
    seo: 50,
    ...thresholds,
  };

  await playAudit({
    page,
    thresholds: defaultThresholds,
    reports: {
      formats: { html: true, json: true },
      directory: REPORTS_DIR,
      name: `lighthouse-${pageName}`,
    },
    port: 9222,
  });
}

module.exports = { runLighthouseAudit, REPORTS_DIR };
