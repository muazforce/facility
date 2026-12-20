// Signs the user out after a period with no activity.
// Supabase keeps refreshing the access token while the session is in use; this module
// ends the session when nobody has clicked, typed, scrolled or touched the system for
// IDLE_TIMEOUT_MS. The last activity time is kept in localStorage so every open tab
// shares it, and a session left in a closed browser is ended when the site is reopened.
const IdleSession = {
    TIMEOUT_MS: 45 * 60 * 1000,
    WARNING_MS: 2 * 60 * 1000,
    CHECK_MS: 15 * 1000,
    STORAGE_KEY: 'fm_last_activity',
    WRITE_THROTTLE_MS: 15 * 1000,
    _lastWrite: 0,
    _timer: null,
    _signingOut: false,
    now: () => Date.now(),

    lastActivity() {
        const value = Number(localStorage.getItem(this.STORAGE_KEY));
        return Number.isFinite(value) && value > 0 ? value : null;
    },

    markActive(force = false) {
        const now = this.now();
        if (!force && now - this._lastWrite < this.WRITE_THROTTLE_MS) return;
        this._lastWrite = now;
        try { localStorage.setItem(this.STORAGE_KEY, String(now)); } catch (_) { /* storage full or blocked */ }
    },

    idleFor() {
        const last = this.lastActivity();
        return last === null ? 0 : Math.max(0, this.now() - last);
    },

    isExpired() {
        return this.lastActivity() !== null && this.idleFor() >= this.TIMEOUT_MS;
    },

    clear() {
        try { localStorage.removeItem(this.STORAGE_KEY); } catch (_) { }
    },

    // Call before using a stored session. Returns false (and signs out) when it went stale.
    async checkStoredSession() {
        if (this.isExpired()) {
            await this.signOut();
            return false;
        }
        if (this.lastActivity() === null) this.markActive(true);
        return true;
    },

    async signOut() {
        this.clear();
        try { await supabaseClient.auth.signOut({ scope: 'local' }); } catch (_) { }
    },

    start(onTimeout) {
        this.stop();
        this._onTimeout = onTimeout;
        this._onActivity = e => {
            // While the warning is up, a mouse drifting towards "Stay signed in" must not hide it.
            if (this._warningShown && e.type === 'mousemove') return;
            this.markActive(this._warningShown);
            if (this._warningShown) this.check();
        };
        ['mousedown', 'mousemove', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach(type =>
            window.addEventListener(type, this._onActivity, { capture: true, passive: true }));
        this._onStorage = e => { if (e.key === this.STORAGE_KEY) this.check(); };
        window.addEventListener('storage', this._onStorage);
        this._onVisible = () => { if (document.visibilityState === 'visible') this.check(); };
        document.addEventListener('visibilitychange', this._onVisible);
        this.markActive(true);
        this._timer = setInterval(() => this.check(), this.CHECK_MS);
    },

    stop() {
        if (this._timer) clearInterval(this._timer);
        this._timer = null;
        if (this._onActivity) ['mousedown', 'mousemove', 'keydown', 'wheel', 'scroll', 'touchstart'].forEach(type =>
            window.removeEventListener(type, this._onActivity, { capture: true }));
        if (this._onStorage) window.removeEventListener('storage', this._onStorage);
        if (this._onVisible) document.removeEventListener('visibilitychange', this._onVisible);
        this.hideWarning();
    },

    async check() {
        if (this._signingOut) return;
        const idle = this.idleFor();
        if (idle >= this.TIMEOUT_MS) {
            this._signingOut = true;
            this.stop();
            await this.signOut();
            if (this._onTimeout) this._onTimeout();
            return;
        }
        if (idle >= this.TIMEOUT_MS - this.WARNING_MS) this.showWarning(this.TIMEOUT_MS - idle);
        else this.hideWarning();
    },

    showWarning(remainingMs) {
        let box = document.getElementById('idle-warning');
        if (!box) {
            box = document.createElement('div');
            box.id = 'idle-warning';
            box.setAttribute('role', 'alertdialog');
            box.setAttribute('aria-live', 'assertive');
            box.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:10000;max-width:340px;background:#fff;border:1px solid #fcd34d;border-left:4px solid #d97706;border-radius:10px;box-shadow:0 10px 30px rgba(15,23,42,.18);padding:14px 16px;font-size:13px;color:#1e293b';
            box.innerHTML = '<strong style="display:block;margin-bottom:4px">Still there?</strong>'
                + '<span id="idle-warning-text"></span>'
                + '<div style="margin-top:10px;text-align:right"><button type="button" class="btn-primary btn-sm" id="idle-stay">Stay signed in</button></div>';
            document.body.appendChild(box);
            box.querySelector('#idle-stay').addEventListener('click', () => { this.markActive(true); this.hideWarning(); });
        }
        const minutes = Math.max(1, Math.ceil(remainingMs / 60000));
        box.querySelector('#idle-warning-text').textContent =
            `You will be signed out in about ${minutes} minute${minutes === 1 ? '' : 's'} because there has been no activity.`;
        this._warningShown = true;
    },

    hideWarning() {
        document.getElementById('idle-warning')?.remove();
        this._warningShown = false;
    }
};
