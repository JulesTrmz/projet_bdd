(function () {
    'use strict';

    const SESSION_KEY = 'THE_ENT_SESSION';
    const path = window.location.pathname.toLowerCase();
    const isInstitute = path.includes('/institute/');
    const ecoleSlug = isInstitute ? 'institute' : 'efrei';
    const pageEcoleId = isInstitute ? 2 : 1;

    function loadSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.userId && parsed.role && parsed.ecoleId) {
                return parsed;
            }
        } catch (e) {}
        return null;
    }

    const session = loadSession();
    if (!session) {
        window.location.href = `/connexion.html?ecole=${ecoleSlug}`;
        return;
    }

    const expectedFolder = session.ecoleId === 2 ? 'institute' : 'efrei';
    if (expectedFolder !== ecoleSlug) {
        window.location.href = `/${expectedFolder}/accueil-${session.role}.html`;
        return;
    }

    if (
        (path.includes('accueil-admin') && session.role !== 'admin') ||
        (path.includes('accueil-prof') && session.role !== 'prof') ||
        (path.includes('accueil-eleve') && session.role !== 'eleve')
    ) {
        window.location.href = `/${expectedFolder}/accueil-${session.role}.html`;
        return;
    }

    document.documentElement.setAttribute('data-theme', ecoleSlug);

    function hexToRgb(hex) {
        const clean = (hex || '').replace('#', '');
        if (clean.length !== 6) return null;
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return `${r}, ${g}, ${b}`;
    }

    function formatNom(prenom, nom) {
        const cap = (s) => (s || '').replace(/\b\w/g, c => c.toUpperCase());
        return `${cap(prenom)} ${cap(nom)}`.trim();
    }

    window.formatNom = formatNom;

    window.showToast = function (message, type = 'info') {
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        const icon = type === 'success' ? '✅' : type === 'error' ? '🚫' : 'ℹ️';
        toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(8px)';
            toast.style.transition = 'all 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 4200);
    };

    window.showSqlError = function (err) {
        const message = err && err.message ? err.message : String(err);
        const code = err && err.code ? ` (SQLSTATE ${err.code})` : '';
        window.showToast(message, 'error');

        let banner = document.getElementById('sqlErrorBanner');
        if (!banner) {
            const main = document.querySelector('main.container');
            if (main) {
                banner = document.createElement('div');
                banner.id = 'sqlErrorBanner';
                banner.className = 'sql-error-banner';
                main.prepend(banner);
            }
        }
        if (banner) {
            banner.innerHTML = `
                <div>
                    <div class="sql-error-title">Erreur renvoyée par PostgreSQL${code}</div>
                    <div class="sql-error-message"></div>
                </div>
                <button type="button" class="btn btn-sm btn-outline" id="closeSqlErrorBtn">Fermer</button>
            `;
            banner.querySelector('.sql-error-message').textContent = message;
            banner.classList.add('visible');
            banner.querySelector('#closeSqlErrorBtn').addEventListener('click', () => {
                banner.classList.remove('visible');
            });
            banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    };

    window.clearSqlError = function () {
        const banner = document.getElementById('sqlErrorBanner');
        if (banner) banner.classList.remove('visible');
    };

    window.apiRequest = async function (url, options = {}) {
        const ctx = window.THE_ENT_CONTEXT;
        const headers = {
            'Content-Type': 'application/json',
            'x-user-role': ctx.currentRole,
            'x-user-id': String(ctx.currentUserId),
            'x-ecole-id': String(ctx.ecoleId),
            ...(options.headers || {})
        };
        const res = await fetch(url, { ...options, headers });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(payload.error || `Erreur HTTP ${res.status}`);
            err.code = payload.code || null;
            err.status = res.status;
            throw err;
        }
        return payload;
    };

    window.THE_ENT_CONTEXT = {
        ecoleSlug,
        ecoleId: pageEcoleId,
        currentRole: session.role,
        currentUserId: session.userId,
        data: null,
        logout: function () {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = `/connexion.html?ecole=${ecoleSlug}`;
        }
    };

    let resolveReady;
    window.THE_ENT_READY = new Promise((resolve) => {
        resolveReady = resolve;
    });

    document.addEventListener('DOMContentLoaded', async () => {
        const navHome = document.getElementById('navHomeLink');
        if (navHome) {
            navHome.href = `accueil-${session.role}.html`;
        }

        const logoutBtn = document.getElementById('btnLogout');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => window.THE_ENT_CONTEXT.logout());
        }

        try {
            const context = await window.apiRequest(`/api/ecoles/${pageEcoleId}/context`);
            window.THE_ENT_CONTEXT.data = context;

            if (context.ecole) {
                const root = document.documentElement;
                root.style.setProperty('--primary', context.ecole.couleurPrimaire);
                root.style.setProperty('--secondary', context.ecole.couleurSecondaire);
                const rgb1 = hexToRgb(context.ecole.couleurPrimaire);
                const rgb2 = hexToRgb(context.ecole.couleurSecondaire);
                if (rgb1) root.style.setProperty('--primary-rgb', rgb1);
                if (rgb2) root.style.setProperty('--secondary-rgb', rgb2);
            }

            const user = context.activeUser;
            if (user) {
                const nameEl = document.getElementById('headerUserName');
                const roleEl = document.getElementById('headerUserRole');
                const avatarEl = document.getElementById('headerUserAvatar');

                if (nameEl) nameEl.textContent = formatNom(user.prenom, user.nom);
                if (roleEl) {
                    const labels = {
                        eleve: `Élève · #${user.idUtilisateur}`,
                        prof: `Professeur · #${user.idUtilisateur}`,
                        admin: `Admin · #${user.idUtilisateur}`
                    };
                    roleEl.textContent = labels[user.role] || user.role;
                }
                if (avatarEl) {
                    avatarEl.textContent = user.role === 'admin' ? '👩‍💼' : user.role === 'prof' ? '👨‍🏫' : '👨‍🎓';
                }
            }

            resolveReady(context);
        } catch (err) {
            window.showSqlError(err);
            resolveReady(null);
        }
    });
})();
