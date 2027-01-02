'use strict';

(() => {
    const NOT_FOUND_PAGE = '/html/404.html'; // use root-relative path so it works from any folder

    document.addEventListener('click', async (e) => {
        // Don't hijack Ctrl/Cmd/Shift/middle-clicks
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

        const link = e.target.closest('a[href]');
        if (!link || link.hasAttribute('download')) return;

        const rawHref = link.getAttribute('href').trim();

        // Ignore empty anchors, mailto, tel, javascript:, and external links
        if (
            !rawHref ||
            rawHref === '#' ||
            rawHref.startsWith('#') ||
            rawHref.startsWith('mailto:') ||
            rawHref.startsWith('tel:') ||
            rawHref.startsWith('javascript:') ||
            link.target === '_blank'
        ) {
            return;
        }

        const url = new URL(link.href, window.location.href);
        if (url.origin !== window.location.origin) return;

        // Don't loop if already going to 404
        if (url.pathname.endsWith('/404.html')) return;

        e.preventDefault();

        try {
            const res = await fetch(url.pathname, { method: 'HEAD' });
            window.location.href = res.ok ? url.href : NOT_FOUND_PAGE;
        } catch {
            window.location.href = NOT_FOUND_PAGE;
        }
    });
})();