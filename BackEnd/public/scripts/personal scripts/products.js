'use strict';

(() => {
	const $ = (sel, ctx = document) => ctx.querySelector(sel);
	const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

	const notify = (msg, type = 'info') => {
		if (window.showToast) window.showToast(msg, type);
		else if (window.BenIbe?.toast) window.BenIbe.toast(msg);
	};

	/* ---------- single product page controls (safe on products.html) ---------- */
	let currentProduct = null;
	const mainImg = $('#mainImg');

	if (mainImg) {
		$$('.thumb').forEach((t) =>
			t.addEventListener('click', () => {
				$$('.thumb').forEach((x) => {
					x.classList.toggle('active', x === t);
					x.setAttribute('aria-selected', String(x === t));
				});
				mainImg.style.opacity = 0;
				setTimeout(() => {
					mainImg.src = t.dataset.src;
					mainImg.style.opacity = 1;
				}, 180);
			})
		);

		// Load clicked product from ?id=...
		const productId = new URLSearchParams(window.location.search).get('id');
		if (productId) {
			(async () => {
				try {
					const products = window.BenIbe?.fetchPublicProducts
						? await window.BenIbe.fetchPublicProducts()
						: ((await (await fetch('/api/products/public')).json()).products || []);

					const product = products.find((p) => String(p.id) === String(productId));
					if (!product) return;

					currentProduct = product;

					if (product.photo) mainImg.src = product.photo;
					mainImg.alt = product.name || 'Product';

					const titleEl = $('#product-name') || $('h1');
					if (titleEl) titleEl.textContent = product.name;

					const priceEl = $('#product-price') || $('.price');
					if (priceEl) {
						priceEl.textContent = window.BenIbe?.peso
							? window.BenIbe.peso(product.price)
							: '₱' + Number(product.price || 0).toLocaleString('en-PH');
					}

					const descEl = $('#product-desc') || $('#product-description');
					if (descEl) descEl.textContent = product.description || '';
				} catch (err) {
					console.error('Failed to load product details:', err);
					notify('Could not load product details.', 'error');
				}
			})();
		}
	}

	const selectColors = ['White', 'Pink', 'Red', 'Purple', 'Lavender', 'Yellow', 'Blue', 'Peach', 'Cream'];
	$$('.color').forEach((s) => {
		s.innerHTML =
			'<option value="" selected>Color</option>' +
			selectColors.map((c) => `<option>${c}</option>`).join('');
	});

	const qty = $('#qty');
	const minus = $('#minus');
	const plus = $('#plus');
	if (qty && minus && plus) {
		const setQty = (v) => {
			qty.value = Math.min(99, Math.max(1, parseInt(v, 10) || 1));
		};
		minus.onclick = () => setQty(+qty.value - 1);
		plus.onclick = () => setQty(+qty.value + 1);
		qty.addEventListener('change', () => setQty(qty.value));
	}

	const photo = $('#photo');
	if (photo) {
		photo.addEventListener('change', (e) => {
			const f = e.target.files[0];
			if (!f) return;
			if (!f.type.startsWith('image/') || f.size > 5 * 1048576) {
				notify('Choose an image under 5 MB.', 'error');
				e.target.value = '';
				return;
			}
			const box = $('#photoBox');
			if (!box) return;
			const img = new Image();
			img.alt = 'Your reference photo';
			img.src = URL.createObjectURL(f);
			box.replaceChildren(img);
		});
	}

	const loc = $('#loc');
	if (loc) {
		loc.addEventListener('blur', () => {
			if (!loc.value) return;
			const fr = loc.closest('.frame');
			const ok = loc.value.trim().length >= 8;
			fr?.classList.toggle('invalid', !ok);
			const err = $('#locErr');
			if (err) err.textContent = ok ? '' : 'Enter your full delivery address (at least street and city).';
		});
	}

	/* ---------- single product page: Add to Cart ---------- */
	const addCartBtn = $('#addCart');
	if (addCartBtn) {
		addCartBtn.addEventListener('click', () => {
			const productId = currentProduct?.id || new URLSearchParams(window.location.search).get('id') || '';
			const name = currentProduct?.name || ($('#product-name') || $('h1'))?.textContent?.trim() || 'Product';
			const rawPrice = ($('#product-price') || $('.price'))?.textContent || '0';
			const price = currentProduct?.price ?? (Number(rawPrice.replace(/[^0-9.]/g, '')) || 0);
			const selectedColors = $$('.color').map((s) => s.value).filter(Boolean);

			const item = {
				id: productId,
				name,
				price,
				photo: currentProduct?.photo || mainImg?.src || '../assets/product.svg',
				qty: Math.min(99, Math.max(1, parseInt(qty?.value, 10) || 1)),
				options: selectedColors.length ? [`Colors: ${selectedColors.join(', ')}`] : [],
				dedication: $('#dedication')?.value?.trim() || '',
				note: $('#note')?.value?.trim() || '',
				address: loc?.value?.trim() || '',
				referencePhoto: photo?.files?.[0]?.name || ''
			};

			if (window.cartApi?.addItem) {
				window.cartApi.addItem(item);
				notify(`Added ${name} to cart`, 'success');
			} else {
				notify('Cart is not ready yet. Make sure cartApi.js is loaded.', 'error');
			}
		});
	}

	/* ---------- products.html: data, grid & pagination ---------- */
	const grid = $('#product-grid');
	const countEl = $('#count');
	const pagerEl = $('#pager');

	if (!grid) {
		document.addEventListener('bi:search', (e) => {
			e.preventDefault();
			location.href = 'products.html' + (e.detail?.query ? '?q=' + encodeURIComponent(e.detail.query) : '');
		});
		return;
	}

	const PER_PAGE = 12;
	let allProducts = [];
	let filteredProducts = [];
	let currentPage = 1;

	function renderPager(total) {
		if (!pagerEl) return;
		const totalPages = Math.ceil(total / PER_PAGE);
		if (totalPages <= 1) {
			pagerEl.innerHTML = '';
			return;
		}

		let html = `<button type="button" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>Prev</button>`;
		for (let i = 1; i <= totalPages; i++) {
			html += `<button type="button" data-page="${i}" aria-current="${i === currentPage ? 'page' : 'false'}">${i}</button>`;
		}
		html += `<button type="button" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>`;
		pagerEl.innerHTML = html;
	}

	pagerEl?.addEventListener('click', (e) => {
		const btn = e.target.closest('button[data-page]');
		if (!btn || btn.disabled) return;
		currentPage = Number(btn.dataset.page);
		render();
		$('#top')?.scrollIntoView({ behavior: 'smooth' });
	});

	function render() {
		const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PER_PAGE));
		if (currentPage > totalPages) currentPage = totalPages;

		const start = (currentPage - 1) * PER_PAGE;
		const pageItems = filteredProducts.slice(start, start + PER_PAGE);

		if (countEl) {
			countEl.textContent = `${filteredProducts.length} product${filteredProducts.length === 1 ? '' : 's'} found`;
		}

		if (!pageItems.length) {
			grid.innerHTML = `<p class="empty">No products match your filters.</p>`;
		} else if (window.BenIbe?.renderProductCard) {
			grid.innerHTML = pageItems.map(window.BenIbe.renderProductCard).join('');
		}

		renderPager(filteredProducts.length);
	}

	function applyFilters(criteria = {}) {
		const {
			query = '',
			minPrice = 0,
			maxPrice = Infinity,
			colors = new Set(),
			categories = new Set(),
			minRating = 0
		} = criteria;

		filteredProducts = allProducts.filter((p) => {
			const price = Number(p.price || 0);
			const rating = Number(p.rating || 0);
			const pCat = (p.category || '').toLowerCase();
			const pColor = (p.color || '').toLowerCase();
			const pName = (p.name || '').toLowerCase();
			const pDesc = (p.description || '').toLowerCase();

			if (price < minPrice || price > maxPrice) return false;
			if (minRating > 0 && rating < minRating) return false;
			if (query && !`${pName} ${pCat} ${pColor} ${pDesc}`.includes(query)) return false;

			if (colors.size > 0) {
				const productColors = pColor.split(',').map((c) => c.trim()).filter(Boolean);
				if (![...colors].some((c) => productColors.includes(c.toLowerCase()))) return false;
			}

			if (categories.size > 0) {
				if (![...categories].some((c) => c.toLowerCase() === pCat)) return false;
			}

			return true;
		});

		currentPage = 1;
		render();
	}

	window.BenIbeCatalog = {
		getProducts: () => allProducts,
		applyFilters
	};

	async function loadProducts() {
		try {
			const fetchFn = window.BenIbe?.fetchPublicProducts;
			allProducts = fetchFn
				? await fetchFn()
				: ((await (await fetch('/api/products/public')).json()).products || []);

			filteredProducts = allProducts;
			render();
			document.dispatchEvent(new CustomEvent('bi:products-loaded', { detail: { products: allProducts } }));
		} catch (err) {
			console.error('Failed to load products:', err);
			grid.innerHTML = `<p class="empty">Could not load products.</p>`;
		}
	}

	loadProducts();
})();