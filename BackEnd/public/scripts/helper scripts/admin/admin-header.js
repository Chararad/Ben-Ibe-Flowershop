(() => {
    'use strict';

    const ROLE_LABELS = {
        2: 'Administrator',
        3: 'Inventory Admin'
    };

    const CONFIG = {
        logoutEndpoint: '/api/auth/logout'
    };

    function goToLogin(email = '') {
        const query = email ? `?openLogin=1&email=${encodeURIComponent(email)}` : `?openLogin=1`;
        location.href = `../index.html${query}`;
    }

    function getFullName(user) {
        if (!user) return 'Admin';
        const first = user.first_name || user.firstName || '';
        const last = user.last_name || user.lastName || '';
        const combined = `${first} ${last}`.trim();
        return combined || user.name || user.email || 'Admin';
    }

    function updateAdminHeader(user, roleId) {
        const fullName = getFullName(user);
        const roleLabel = ROLE_LABELS[Number(roleId)] || 'Administrator';
        const avatarUrl = user?.avatar_url || user?.avatarUrl || user?.picture || '';

        const greetEl = document.querySelector('#greet');
        const nameEl = document.querySelector('#meName');
        const roleEl = document.querySelector('#meRole');

        if (greetEl) greetEl.textContent = `Blooming Day, ${fullName}!`;
        if (nameEl) nameEl.textContent = fullName;
        if (roleEl) roleEl.textContent = roleLabel;

        if (avatarUrl) {
            document.querySelectorAll('.av-w').forEach(el => {
                el.style.backgroundImage = `url("${avatarUrl}")`;
                el.classList.add('has-img');
            });
        }
    }

    function bindAccountMenu() {
        const meBtn = document.querySelector('#meBtn');
        const mePop = document.querySelector('#mePop');
        if (!meBtn || !mePop) return;

        // Open / close dropdown
        meBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = !mePop.hidden;
            mePop.hidden = isOpen;
            meBtn.setAttribute('aria-expanded', String(!isOpen));
        });

        // Close when clicking outside
        document.addEventListener('click', (e) => {
            if (!mePop.hidden && !mePop.contains(e.target) && !meBtn.contains(e.target)) {
                mePop.hidden = true;
                meBtn.setAttribute('aria-expanded', 'false');
            }
        });

        // Close on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !mePop.hidden) {
                mePop.hidden = true;
                meBtn.setAttribute('aria-expanded', 'false');
                meBtn.focus();
            }
        });

        // Wire up logout button (matches #adminLogoutBtn, #logoutBtn, or any button inside #mePop)
        const logoutBtn = mePop.querySelector('#adminLogoutBtn, #logoutBtn, [data-logout], button');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                logoutBtn.disabled = true;
                try {
                    await fetch(CONFIG.logoutEndpoint, {
                        method: 'POST',
                        credentials: 'include'
                    });
                } catch (err) {
                    console.error('Logout error:', err);
                } finally {
                    goToLogin();
                }
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindAccountMenu);
    } else {
        bindAccountMenu();
    }

    document.addEventListener('bi:admin-ready', (e) => {
        const { user, roleId } = e.detail || {};
        if (user) updateAdminHeader(user, roleId);
    });

    window.BenIbeAdminHeader = { update: updateAdminHeader };
})();