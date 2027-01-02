/* Ben Ibe Flowers - main site */
(() => {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const shell = window.BenIbeShell;

    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // ==========================================
    // HELPERS
    // ==========================================

    const escapeHtml = (s) =>
        String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH');

    const renderStars = (r) => {
        const filled = Math.round(r || 0);
        return '★'.repeat(filled) + '☆'.repeat(5 - filled);
    };

    const t12 = (t) => {
        const [h, m] = String(t).split(':').map(Number);
        return {
            txt: `${h % 12 || 12}:${String(m).padStart(2, '0')}`,
            ap: h < 12 ? 'AM' : 'PM'
        };
    };

    const formatWhen = (date, start, end) => {
        const [y, m, d] = String(date).split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        if (Number.isNaN(dt.getTime())) return '—';

        const a = t12(start);
        const b = t12(end);
        const startAp = a.ap === b.ap ? '' : ` ${a.ap}`;
        return `${DAYS[dt.getDay()]}, ${d} ${MONTHS[m - 1]} • ${a.txt}${startAp} - ${b.txt} ${b.ap}`;
    };

   // ==========================================
    // SHARED PRODUCT CARD GENERATOR
    // ==========================================

    function renderProductCard(p) {
		const photo = p.photo || '../assets/product.svg';
		const rating = Number(p.rating || 0);
		const count = Number(p.count || 0);

		return `
			<article class="card" data-id="${escapeHtml(p.id)}" data-category="${escapeHtml(p.category || '')}" data-name="${escapeHtml(p.name)}" data-price="${Number(p.price || 0)}" data-photo="${escapeHtml(photo)}">
				<div class="ph">
					<img src="${escapeHtml(photo)}" alt="${escapeHtml(p.name)}" loading="lazy" width="300" height="400">
				</div>
				<div class="row">
					<span>${escapeHtml(p.name)}</span>
					<span class="stars" aria-label="${rating} out of 5">${renderStars(rating)} <small>(${count})</small></span>
				</div>
				<div class="row">
					<span class="price">${peso(p.price)}</span>
					<button class="add" type="button" aria-label="Add ${escapeHtml(p.name)} to cart">+</button>
				</div>
			</article>
		`;
	}

    async function fetchPublicProducts(category = '') {
        const url = category
            ? `/api/products/public?category=${encodeURIComponent(category)}`
            : '/api/products/public';

        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to load products');
        const { products = [] } = await res.json();
        return products;
    }

    async function renderProductGrid(selector, { category = '', limit = null, emptyText = 'No products available right now.' } = {}) {
        const grid = typeof selector === 'string' ? $(selector) : selector;
        if (!grid) return [];

        try {
            const products = await fetchPublicProducts(category);
            const shown = limit ? products.slice(0, limit) : products;

            if (!shown.length) {
                grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;opacity:.7;">${escapeHtml(emptyText)}</p>`;
                return products;
            }

            grid.innerHTML = shown.map(renderProductCard).join('');
            return products;
        } catch (err) {
            console.error('Failed to load products:', err);
            grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;opacity:.7;">Could not load products.</p>`;
            return [];
        }
    }
    // ==========================================
    // HERO SLIDER
    // ==========================================

    function initHeroSlider() {
        const slides = $$('.hero-slide');
        if (slides.length <= 1) return;

        const hero = $('.hero');
        const dots = $('.hero-dots');
        const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let cur = 0;
        let timer;

        dots.innerHTML = slides
            .map((_, i) => `<button type="button" aria-label="Show image ${i + 1}" aria-current="${i === 0}"></button>`)
            .join('');

        const go = (next) => {
            if (next === cur) return;
            const from = slides[cur];
            const to = slides[next];

            to.classList.remove('is-leaving');
            to.style.transition = 'none';
            to.style.transform = 'translateX(100%)';
            void to.offsetWidth;
            to.style.transition = '';
            to.style.transform = '';

            from.classList.remove('is-active');
            from.classList.add('is-leaving');
            to.classList.add('is-active');

            setTimeout(() => from.classList.remove('is-leaving'), 950);
            $$('button', dots).forEach((btn, i) => btn.setAttribute('aria-current', i === next));
            cur = next;
        };

        const play = () => {
            if (reduceMotion) return;
            clearInterval(timer);
            timer = setInterval(() => go((cur + 1) % slides.length), 5000);
        };

        dots.addEventListener('click', (e) => {
            const index = $$('button', dots).indexOf(e.target.closest('button'));
            if (index > -1) {
                go(index);
                play();
            }
        });

        hero.addEventListener('mouseenter', () => clearInterval(timer));
        hero.addEventListener('mouseleave', play);
        play();
    }

    // ==========================================
    // SCROLL REVEAL & BACK-TO-TOP
    // ==========================================

    function initScrollReveal() {
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('in');
                        io.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );
        $$('.reveal').forEach((el) => io.observe(el));
    }

    function initBackToTop() {
        const toTop = $('#to-top');
        if (!toTop) return;
        addEventListener('scroll', () => toTop.classList.toggle('show', scrollY > 600), { passive: true });
        toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
    }

    // ==========================================
    // INIT
    // ==========================================

    // Make every .card clickable on both index.html and products.html
    // Handle "+" Add to Cart AND card navigation on index.html & products.html
	document.addEventListener('click', (e) => {
		const addBtn = e.target.closest('.add');
		if (addBtn) {
			e.preventDefault();
			e.stopPropagation();

			const card = addBtn.closest('.card');
			console.log('ADD CLICKED:', { card, dataset: card?.dataset, hasCartApi: !!window.cartApi });

			if (!card) return;

			if (!window.cartApi?.addItem) {
				console.error('cartApi.js is not loaded on this page');
				return;
			}

			window.cartApi.addItem({
				id: card.dataset.id || '',
				name: card.dataset.name || 'Product',
				price: Number(card.dataset.price || 0),
				photo: card.dataset.photo || '../assets/product.svg',
				qty: 1
			});

			const msg = `Added ${card.dataset.name || 'item'} to cart`;
			if (window.showToast) window.showToast(msg, 'success');
			else shell?.toast?.(msg);
			return;
		}

		const card = e.target.closest('.card[data-id]');
		if (!card) return;

		const id = card.dataset.id;
		window.location.href = `/html/product.html?id=${encodeURIComponent(id)}`;
	});

    if ($('#product-grid') && !$('#product-grid').dataset.static) {
        renderProductGrid('#product-grid', { limit: 10 });
    }
    initHeroSlider();
    initScrollReveal();
    initBackToTop();

    window.BenIbe = {
        toast: shell.toast,
        open: shell.openModal,
        close: shell.closeModal,
        formatWhen,
        escapeHtml,
        peso,
        renderStars,
        renderProductCard,
        fetchPublicProducts,
        renderProductGrid
    };
})();