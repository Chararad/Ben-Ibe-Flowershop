(() => {
    'use strict';

    const ROOT = new URL('../', document.currentScript.src).href;
    const url = path => ROOT + path;

    const ADMIN_ONLY_PAGES = ['bookings', 'customers', 'staff'];

    const svg = (inner, size = 22, strokeWidth = 1.5) =>
        `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

    const SIDEBARS = {
        admin: {
            label: 'Admin navigation',
            logo: {
                src: 'assets/sidebar-logo.svg',
                href: 'index.html',
                alt: 'Ben Ibe Flowers',
                label: 'Ben Ibe Flowers storefront'
            },
            items: [
                { id: 'dashboard', label: 'Dashboard', href: 'admin/admin-dashboard.html', roles: [2, 3], icon: '<path d="M3 11.500 12 4l9 7.500"/><path d="M5.500 10v10h13V10"/><path d="M10 20v-6h4v6"/>' },
                { id: 'orders', label: 'Orders', href: 'admin/admin-orders.html', roles: [2, 3], icon: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
                { id: 'bookings', label: 'Bookings', href: 'admin/admin-bookings.html', roles: [2], icon: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="m9.500 15 2 2 3.500-3.500"/>' },
                { id: 'products', label: 'Products', href: 'admin/admin-products.html', roles: [2, 3], icon: '<circle cx="12" cy="12" r="2.500"/><path d="M12 3c2 2 2 4.500 0 6.500C10 7.500 10 5 12 3zM12 21c-2-2-2-4.500 0-6.500 2 2 2 4.500 0 6.500zM3 12c2-2 4.500-2 6.500 0-2 2-4.500 2-6.500 0zM21 12c-2 2-4.500 2-6.500 0 2-2 4.500-2 6.500 0z"/>' },
                { id: 'customers', label: 'Customers', href: 'admin/admin-customers.html', roles: [2], icon: '<path d="M4 9h16v10H4z"/><circle cx="12" cy="14" r="2.500"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>' },
                { id: 'staff', label: 'Staff', href: 'admin/admin-staff.html', roles: [2], icon: '<circle cx="9" cy="9" r="3"/><path d="M3.500 19c0-3 2.500-5 5.500-5s5.500 2 5.500 5"/><circle cx="17" cy="9.500" r="2.200"/><path d="M16 14.200c3 0 4.800 1.800 4.800 4.300"/>' },
                { id: 'profile', label: 'Profile Settings', href: 'admin/admin-profile.html', roles: [2, 3], icon: '<circle cx="12" cy="12" r="3"/><path d="M19.400 13a7.500 7.500 0 0 0 0-2l2-1.500-2-3.400-2.300 1a7.500 7.500 0 0 0-1.700-1L15 3.500h-4l-.4 2.600a7.500 7.500 0 0 0-1.700 1l-2.300-1-2 3.400 2 1.500a7.500 7.500 0 0 0 0 2l-2 1.500 2 3.400 2.300-1a7.500 7.500 0 0 0 1.700 1l.4 2.600h4l.4-2.600a7.500 7.500 0 0 0 1.700-1l2.300 1 2-3.400z"/>' }
            ]
        }
    };

    function renderAdminSidebar(active, roleId = 2) {
        const def = SIDEBARS.admin;
        const allowed = def.items.filter(i => i.roles.includes(Number(roleId)));
        const links = allowed.map(i => {
            const on = i.id === active;
            return `<li><a class="bi-sidebar__link${on ? ' is-active' : ''}" href="${url(i.href)}"${on ? ' aria-current="page"' : ''}>${svg(i.icon)}${i.label}</a></li>`;
        }).join('');

        return `
            <aside class="bi bi-sidebar bi-sidebar--admin" id="sidebar" aria-label="${def.label}">
                <a class="bi-sidebar__logo" href="${url(def.logo.href)}" aria-label="${def.logo.label}">
                    <img src="${url(def.logo.src)}" alt="${def.logo.alt}" width="124" height="124">
                </a>
                <nav class="bi-sidebar__nav">
                    <ul id="admin-nav">${links}</ul>
                </nav>
            </aside>
            <div class="bi-scrim" id="scrim" hidden></div>`;
    }

    function mountAdminSidebar(active, roleId = 2) {
        const el = document.querySelector('[data-bi="sidebar"][data-variant="admin"], [data-bi="admin-sidebar"], #sidebar');
        if (!el) return;
        const tpl = document.createElement('template');
        tpl.innerHTML = renderAdminSidebar(active || el.dataset.active || '', roleId).trim();
        el.replaceWith(tpl.content);
    }

    async function guardAdminPage(){
        const placeholder = document.querySelector('[data-bi="sidebar"][data-variant="admin"], [data-bi="admin-sidebar"], #sidebar');
        const activePage = placeholder?.dataset?.active || '';

        try{
            const res = await fetch('/api/auth/me', {
                credentials: 'include'
            });

            if(!res.ok){
                location.href = url('index.html#login');
                return;
            }

            const data = await res.json();
            const user = data.user || data;
            const roleId = Number(user?.role_id);

            if(roleId !== 2 && roleId !== 3){
                location.href = url('index.html');
                return;
            }

            if(roleId === 3 && ADMIN_ONLY_PAGES.includes(activePage)){
                location.href = url('admin/index-dashboard.html');
                return;
            }
            mountAdminSidebar(activePage, roleId);
            document.dispatchEvent(new CustomEvent('bi:admin-ready', {
                detail: { user, roleId }
            }));
        }

        catch(err){
            location.href = url('index.html');
        }
    }

    guardAdminPage();

    // Auto-mount if an admin placeholder is on the page (defaults to role 2 until shell.js re-renders with real role_id)
    const placeholder = document.querySelector('[data-bi="sidebar"][data-variant="admin"], [data-bi="admin-sidebar"]');
    if (placeholder) mountAdminSidebar(placeholder.dataset.active, 2);

    window.BenIbeAdminSidebar = {
        render: renderAdminSidebar,
        mount: mountAdminSidebar,
        guard: guardAdminPage
    };
})();