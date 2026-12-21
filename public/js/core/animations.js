const __animIntervals = [];

function animateCounter(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    let current = 0;
    const step = Math.max(1, Math.floor(target / 40));
    const interval = setInterval(() => {
        current += step;
        if (current >= target) { current = target; clearInterval(interval); }
        el.textContent = current;
    }, 20);
    __animIntervals.push(interval);
}

function animateCounterValue(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    let current = 0;
    const step = Math.max(1000, Math.floor(target / 40));
    const interval = setInterval(() => {
        current += step;
        if (current >= target) { current = target; clearInterval(interval); }
        el.textContent = UI.formatCurrency(current);
    }, 20);
    __animIntervals.push(interval);
}

function animatePercentage(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    let current = 0;
    const step = Math.max(1, Math.floor(target / 40));
    const interval = setInterval(() => {
        current += step;
        if (current >= target) { current = target; clearInterval(interval); }
        el.textContent = `${current}%`;
    }, 20);
    __animIntervals.push(interval);
}

function clearAnimIntervals() {
    __animIntervals.forEach(clearInterval);
    __animIntervals.length = 0;
}
