const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..', '..');
const publicDir = path.join(root, 'public');
const indexHtml = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');

const localFiles = pattern => [...indexHtml.matchAll(pattern)].map(match => match[1]);
const scripts = localFiles(/<script src="(js\/[^"]+)"/g);
const styles = localFiles(/<link rel="stylesheet" href="(css\/[^"]+)"/g);

const groups = {
    idle: ['js/core/idle.js'],
    auth: ['js/core/auth.js'],
    ui: ['js/core/ui.js', 'js/components/'],
    data: ['js/data/'],
    app: ['js/core/animations.js', 'js/app/', 'js/pages/']
};

function filesIn(group) {
    const files = scripts.filter(file => groups[group].some(prefix => file.startsWith(prefix)));
    if (!files.length) throw new Error(`No scripts found for group: ${group}`);
    return files;
}

function readScripts(group) {
    return filesIn(group).map(file => fs.readFileSync(path.join(publicDir, file), 'utf8')).join('\n');
}

async function addScripts(page, group) {
    for (const file of filesIn(group)) await page.addScriptTag({ path: path.join(publicDir, file) });
}

async function addStyles(page) {
    for (const file of styles) await page.addStyleTag({ path: path.join(publicDir, file) });
}

function readSql(name) {
    const file = ['', 'migrations', 'maintenance']
        .map(folder => path.join(root, 'database', folder, name))
        .find(candidate => fs.existsSync(candidate));
    if (!file) throw new Error(`SQL file not found: ${name}`);
    return fs.readFileSync(file, 'utf8');
}

module.exports = { publicDir, readScripts, addScripts, addStyles, readSql };
