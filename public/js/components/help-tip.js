Object.assign(UI, {
    helpTip(text) {
        const safe = UI.escapeHtml(text);
        return `<span class="help-tip" tabindex="0" role="button" aria-label="${safe}" data-tip="${safe}">?</span>`;
    }
});

(() => {
    if (typeof document === 'undefined') return;
    let bubble = null;

    const hide = () => {
        if (bubble) bubble.hidden = true;
    };

    const show = target => {
        if (!bubble) {
            bubble = document.createElement('div');
            bubble.className = 'tip-bubble';
            bubble.setAttribute('role', 'tooltip');
            document.body.appendChild(bubble);
        }
        bubble.textContent = target.dataset.tip;
        bubble.hidden = false;
        const box = target.getBoundingClientRect();
        const width = bubble.offsetWidth;
        const height = bubble.offsetHeight;
        const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), window.innerWidth - width - 8);
        const above = box.top - height - 8;
        bubble.style.left = left + 'px';
        bubble.style.top = (above >= 8 ? above : box.bottom + 8) + 'px';
    };

    const tipOf = node => node instanceof Element ? node.closest('[data-tip]') : null;

    document.addEventListener('mouseover', e => { const t = tipOf(e.target); if (t) show(t); });
    document.addEventListener('mouseout', e => { if (tipOf(e.target) && !tipOf(e.relatedTarget)) hide(); });
    document.addEventListener('focusin', e => { const t = tipOf(e.target); if (t) show(t); });
    document.addEventListener('focusout', e => { if (tipOf(e.target)) hide(); });
    document.addEventListener('click', e => {
        const t = tipOf(e.target);
        if (t && t.classList.contains('help-tip')) {
            e.preventDefault();
            e.stopPropagation();
            show(t);
        } else if (!t) hide();
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, true);
})();
