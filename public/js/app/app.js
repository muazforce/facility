const App = {
    currentPage: 'dashboard',
    currentCompany: null,

    pages: {
        dashboard: { label: 'Dashboard', icon: 'grid' },
        applications: { label: 'Applications', icon: 'file-text' },
        companies: { label: 'Companies', icon: 'briefcase' },
        banks: { label: 'Banks & BFR', icon: 'building' },
        reports: { label: 'Reports', icon: 'bar-chart' },
        bos_review: { label: 'HOD Review', icon: 'clipboard' },
        my_requests: { label: 'My Requests', icon: 'clipboard' },
        review_history: { label: 'Review History', icon: 'activity' },
        audit_trail: { label: 'Audit Trail', icon: 'activity' },
        collateral: { label: 'Collateral', icon: 'shield' },
        users: { label: 'Users', icon: 'users' },
        settings: { label: 'Settings', icon: 'settings' }
    },

    async init() {
        const session = await Auth.init();
        if (!session) {
            window.location.href = Auth.idleExpired ? 'pages/login.html?reason=idle' : 'landing.html';
            return;
        }
        IdleSession.start(() => { window.location.href = 'pages/login.html?reason=idle'; });
        this.renderShell();
        UI.initSidebar();
        window.addEventListener('hashchange', () => {
            const hash = window.location.hash.slice(1) || 'dashboard';
            const [page, param] = hash.split('|');
            const isSamePage = page === this.currentPage;
            const isSameParam = param === this._currentParam;
            if (!isSamePage || !isSameParam) {
                this.navigate(page, param);
            }
        });
        const initialHash = window.location.hash.slice(1) || 'dashboard';
        const [initialPage, initialParam] = initialHash.split('|');
        this.navigate(initialPage, initialParam);
    },

    renderShell() {
        const root = document.getElementById('app');
        root.innerHTML = `
            <div class="app-layout">
                <aside class="sidebar" id="sidebar">
                    <div class="sidebar-logo">
                        <div class="sidebar-logo-icon">FM</div>
                        <div class="sidebar-logo-text">FM Data<span>Facilities Dashboard</span></div>
                    </div>
                    <nav class="sidebar-nav" id="sidebar-nav">
                        <div class="sidebar-nav-label">Main Menu</div>
                        ${Object.entries(this.pages)
                            .filter(([key]) => (key !== 'users' || Auth.isSuperAdmin()) && (key !== 'bos_review' || Auth.isReviewer()) && (key !== 'my_requests' || !Auth.isSuperAdmin()))
                            .map(([key, p]) =>
                            `<div class="sidebar-nav-item" data-page="${key}">
                                ${this.icons[p.icon]}
                                <span>${p.label}</span>
                            </div>`
                        ).join('')}
                        <div class="sidebar-nav-label">Help</div>
                        <a class="sidebar-nav-item" href="assets/manual-pengguna-fm-data.pdf" target="_blank" rel="noopener">
                            ${this.icons.book}
                            <span>User Manual</span>
                        </a>
                    </nav>
                    <div class="sidebar-footer">
                        <div class="sidebar-user">
                            <div class="sidebar-user-avatar" id="user-avatar">${(Auth.getEmail()[0] || '?').toUpperCase()}</div>
                            <div class="sidebar-user-info">
                                <div class="sidebar-user-name" id="user-name">${Auth.getEmail()}</div>
                                <div class="sidebar-user-role" id="sidebar-user-role">${Auth.getRoleLabel()}</div>
                            </div>
                        </div>
                    </div>
                </aside>
                <div class="main-content">
                    <header class="topbar">
                        <div class="topbar-left">
                            <button class="hamburger-btn" aria-label="Toggle sidebar">${this.icons.grid}</button>
                            <h1 class="topbar-title" id="topbar-title">Dashboard</h1>
                        </div>
                        <div class="topbar-right">
                            <button class="topbar-btn danger" id="btn-logout">${this.icons.logOut} Logout</button>
                        </div>
                    </header>
                    <div class="page-content" id="page-content"></div>
                </div>
            </div>`;
        document.getElementById('btn-logout').addEventListener('click', () => Auth.logout());
        document.querySelectorAll('.sidebar-nav-item[data-page]').forEach(item => {
            item.addEventListener('click', () => {
                const page = item.dataset.page;
                window.location.hash = page;
            });
        });
    },

    async navigate(page, param) {
        if (!this.pages[page]) page = 'dashboard';
        this.currentPage = page;
        this._currentParam = param || null;
        this.currentCompany = null;

        this._navToken = (this._navToken || 0) + 1;
        const myToken = this._navToken;
        const isCurrent = () => this._navToken === myToken;

        document.querySelectorAll('.sidebar-nav-item').forEach(el => {
            el.classList.toggle('active', el.dataset.page === page);
        });
        document.getElementById('topbar-title').textContent = this.pages[page].label;

        const content = document.getElementById('page-content');
        content.onclick = null;
        content.innerHTML = '<div class="skeleton" style="height:320px;border-radius:12px;margin-bottom:24px"></div><div class="skeleton" style="height:200px;border-radius:12px"></div>';

        if (!Auth.isSuperAdmin()) {
            const allowed = await this.isPageAllowed(page);
            if (!isCurrent()) return;
            if (!allowed) {
                this.renderUnfinishedPage(content, page);
                return;
            }
        }

        if (!isCurrent()) return;

        try {
            switch (page) {
                case 'dashboard': await this.renderDashboard(content, isCurrent); break;
                case 'applications': await this.renderApplications(content, param); break;
                case 'companies': await this.renderCompanies(content); break;
                case 'banks': await this.renderBanks(content); break;
                case 'reports': await this.renderReports(content); break;
                case 'bos_review': await this.renderBosReview(content); break;
                case 'my_requests': await this.renderMyRequests(content, isCurrent); break;
                case 'review_history': await this.renderReviewHistory(content); break;
                case 'audit_trail': await this.renderAuditTrail(content, isCurrent); break;
                case 'collateral': await this.renderCollaterals(content); break;
                case 'users': await this.renderUsers(content); break;
                case 'settings': await this.renderSettings(content); break;
            }
        } catch (err) {
            if (!isCurrent()) return;
            content.innerHTML = `<div class="empty-state"><h3>Could not load this page</h3><p>${UI.escapeHtml(UI.errorMessage(err))}</p></div>`;
        }
    },

    async isPageAllowed(page) {
        try {
            if (page === 'bos_review') return Auth.isReviewer();
            if (page === 'my_requests') return true;
            if (!this._pagePermissions) {
                const data = await DB.fetchPagePermissions(Auth.getRole());
                this._pagePermissions = {};
                data.forEach(p => { this._pagePermissions[p.page_key] = p.is_allowed; });
            }
            if (!(page in this._pagePermissions)) return false;
            return this._pagePermissions[page] === true;
        } catch (err) {
            console.warn('RBAC check failed, denying access:', err.message);
            return false;
        }
    },

    renderUnfinishedPage(el, page) {
        const info = this.pages[page] || { label: page, icon: 'grid' };
        el.innerHTML = `
            <div class="unfinished-page">
                <div class="unfinished-badge-top">
                    <span class="badge hold">UNDER DEVELOPMENT</span>
                </div>
                <div class="unfinished-body">
                    <div class="unfinished-icon-wrap">
                        ${this.icons[info.icon] || this.icons.grid}
                    </div>
                    <h2 class="unfinished-title">${info.label}</h2>
                    <p class="unfinished-desc">This module is currently in development and will be available in a future update.</p>
                    <div class="unfinished-sections">
                        <div class="card">
                            <div class="card-header"><div class="card-header-title">Overview</div></div>
                            <div class="card-body">
                                <div class="unfinished-placeholder">
                                    <div class="unfinished-line" style="width:65%"></div>
                                    <div class="unfinished-line" style="width:80%"></div>
                                    <div class="unfinished-line" style="width:40%"></div>
                                    <div class="unfinished-line" style="width:55%"></div>
                                </div>
                            </div>
                        </div>
                        <div class="card" style="margin-top:16px">
                            <div class="card-header"><div class="card-header-title">Data & Reports</div></div>
                            <div class="card-body">
                                <div class="unfinished-placeholder">
                                    <div class="unfinished-line" style="width:90%"></div>
                                    <div class="unfinished-line" style="width:70%"></div>
                                    <div class="unfinished-line" style="width:85%"></div>
                                    <div class="unfinished-line" style="width:45%"></div>
                                </div>
                            </div>
                        </div>
                        <div class="card" style="margin-top:16px">
                            <div class="card-header"><div class="card-header-title">Configuration</div></div>
                            <div class="card-body">
                                <div class="unfinished-placeholder">
                                    <div class="unfinished-row"></div>
                                    <div class="unfinished-row"></div>
                                    <div class="unfinished-row" style="width:60%"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="unfinished-footer-text">Module Version 0.1 &mdash; estimation completion: TBD</div>
            </div>`;
    }
};
