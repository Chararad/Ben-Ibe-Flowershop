'use strict';

(() => {
	const $ = (sel, ctx = document) => ctx.querySelector(sel);
	const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

	const escapeHtml = (s) =>
		String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

	const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH');

	const renderStars = (r) => {
		const filled = Math.round(r || 0);
		return '★'.repeat(filled) + '☆'.repeat(5 - filled);
	};

	// Safe wrappers for your common.js helpers
	const notify = (msg) => (window.toast ? window.toast(msg) : window.BenIbe?.toast?.(msg));
	const showModal = (...args) => (window.openModal ? window.openModal(...args) : window.BenIbe?.open?.(...args));

	let activeProduct = null;
	let allProducts = [];
	let activeCategory = 'All';
	let searchTerm = '';

	const productId = new URLSearchParams(location.search).get('id');

	/* ---------- inject selected product ---------- */
	function injectProduct(p) {
		activeProduct = p;
		const name = p.name || 'Unnamed Product';
		const photo = p.photo || '../assets/product.svg';
		const rating = Number(p.rating || 0);
		const count = Number(p.count || 0);

		document.title = `${name} – Ben Ibe Flowers`;
		if ($('#crumbName')) $('#crumbName').textContent = name;
		if ($('#productName')) $('#productName').textContent = name;
		if ($('#productPrice')) $('#productPrice').textContent = peso(p.price);

		const mainImg = $('#mainImg');
		if (mainImg) {
			mainImg.src = photo;
			mainImg.alt = name;
		}

		// Thumbnails (supports single photo now, or an array of photos later)
		const thumbList = $('#thumbList');
		if (thumbList) {
			const photos = Array.isArray(p.photos) && p.photos.length ? p.photos : [photo];
			thumbList.innerHTML = photos
				.map(
					(src, i) => `
					<button type="button" class="thumb${i === 0 ? ' active' : ''}" role="tab" aria-selected="${i === 0}" data-src="${escapeHtml(src)}">
						<img src="${escapeHtml(src)}" alt="${escapeHtml(name)}, view ${i + 1}">
					</button>`
				)
				.join('');

			$$('.thumb', thumbList).forEach((t) =>
				t.addEventListener('click', () => {
					$$('.thumb', thumbList).forEach((x) => {
						x.classList.toggle('active', x === t);
						x.setAttribute('aria-selected', x === t);
					});
					if (!mainImg) return;
					mainImg.style.opacity = 0;
					setTimeout(() => {
						mainImg.src = t.dataset.src;
						mainImg.style.opacity = 1;
					}, 180);
				})
			);
		}

		// Description & size
		if ($('#productDesc')) {
			$('#productDesc').textContent = p.description || 'No description available.';
		}
		if ($('#productSize')) {
			$('#productSize').textContent = p.size ? `Size/Dimension: ${p.size}` : 'Size/Dimension: —';
		}

		// Ratings
		const starsHtml = renderStars(rating);
		if ($('#ratingLine')) {
			$('#ratingLine').innerHTML = `<span class="stars">${starsHtml}</span> ${rating || 0}${count ? ` <small>(${count})</small>` : ''}`;
		}
		if ($('#avgRating')) $('#avgRating').textContent = rating ? `${rating}/5` : '—/5';
		if ($('#avgStars')) {
			$('#avgStars').textContent = starsHtml;
			$('#avgStars').setAttribute('aria-label', rating ? `${rating} out of 5` : 'No ratings yet');
		}
	}

	/* ---------- selects ---------- */
	const colors = ['White', 'Pink', 'Red', 'Purple', 'Lavender', 'Yellow', 'Blue', 'Peach', 'Cream'];
	$$('.color').forEach((s) => {
		s.innerHTML =
			'<option value="" selected>Color</option>' +
			colors.map((c) => `<option>${c}</option>`).join('');
	});

	/* ---------- quantity ---------- */
	const qty = $('#qty');
	if (qty) {
		const setQty = (v) => {
			qty.value = Math.min(99, Math.max(1, parseInt(v, 10) || 1));
		};
		if ($('#minus')) $('#minus').onclick = () => setQty(+qty.value - 1);
		if ($('#plus')) $('#plus').onclick = () => setQty(+qty.value + 1);
		qty.addEventListener('change', () => setQty(qty.value));
	}

	/* ---------- photo upload preview ---------- */
	$('#photo')?.addEventListener('change', (e) => {
		const f = e.target.files[0];
		if (!f) return;
		if (!f.type.startsWith('image/') || f.size > 5 * 1048576) {
			notify('Choose an image under 5 MB.');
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

	/* ---------- cart + order ---------- */
	function valid() {
		const sel = $('#loc');
		if (!sel) return false;
		const fr = sel.closest('.frame');
		const ok = sel.value.trim().length >= 8;
		fr?.classList.toggle('invalid', !ok);
		if ($('#locErr')) {
			$('#locErr').textContent = ok ? '' : 'Enter your full delivery address (at least street and city).';
		}
		if (!ok) sel.focus();
		return ok;
	}

	$('#loc')?.addEventListener('blur', () => {
		if ($('#loc').value) valid();
	});

	function currentItem() {
		const f = $('#photo')?.files?.[0];
		return {
			id: activeProduct?.id || productId,
			name: activeProduct?.name || 'Product',
			price: Number(activeProduct?.price || 0),
			photo: activeProduct?.photo || '../assets/product.svg',
			qty: +(qty?.value || 1),
			options: ['c1', 'c2', 'c3'].map((id) => $('#' + id)?.value).filter(Boolean),
			dedication: $('#ded')?.value.trim() || '',
			note: $('#notes')?.value.trim() || '',
			address: $('#loc')?.value.trim() || '',
			referencePhoto: f ? f.name : ''
		};
	}

	$('#addCart')?.addEventListener('click', () => {
		if (!activeProduct) return notify('Product is still loading.');
		if (!valid()) return;
		if (typeof window.cartAdd === 'function') {
			window.cartAdd(currentItem());
		}
		notify(`Added ${qty.value} × ${activeProduct.name} to cart`);
	});

	$('#orderForm')?.addEventListener('submit', (e) => {
		e.preventDefault();
		if (!activeProduct) return notify('Product is still loading.');
		if (!valid()) return;

		const v = (id) => escapeHtml($('#' + id)?.value.trim()) || '—';
		const total = (Number(activeProduct.price || 0) * +(qty?.value || 1)).toLocaleString('en-PH');

		showModal(
			'Review your order',
			`<dl>
				<dt>Item</dt><dd>${escapeHtml(activeProduct.name)}</dd>
				<dt>Deliver to</dt><dd>${v('loc')}</dd>
				<dt>Quantity</dt><dd>${qty.value}</dd>
				<dt>Flowers</dt><dd>${v('c1')}</dd>
				<dt>Wrapper</dt><dd>${v('c2')}</dd>
				<dt>Ribbon</dt><dd>${v('c3')}</dd>
				<dt>Total</dt><dd>₱${total}</dd>
			</dl>
			<p class="note">Confirm to add this item and proceed to checkout.</p>`,
			[
				{ label: 'Edit order' },
				{
					label: 'Go to checkout',
					dark: true,
					fn: () => {
						if (typeof window.cartAdd === 'function') {
							window.cartAdd(currentItem());
						}
						location.href = 'order.html';
					}
				}
			]
		);
	});

	/* ---------- "Choose more products" chips + #grid ---------- */
	function renderChips() {
		const chipsEl = $('.chips');
		if (!chipsEl) return;

		const cats = ['All', ...new Set(allProducts.map((p) => p.category).filter(Boolean))];
		chipsEl.innerHTML = cats
			.map((c) => `<button type="button" class="chip" aria-pressed="${c === activeCategory}" data-c="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
			.join('');
	}

	$('.chips')?.addEventListener('click', (e) => {
		const b = e.target.closest('.chip');
		if (!b) return;
		activeCategory = b.dataset.c;
		$$('.chip').forEach((x) => x.setAttribute('aria-pressed', x === b));
		renderGrid();
	});

	function renderGrid() {
		const grid = $('#grid');
		if (!grid) return;

		const list = allProducts
			.filter((p) => {
				if (String(p.id) === String(productId)) return false;
				const matchCat = activeCategory === 'All' || (p.category || '').toLowerCase() === activeCategory.toLowerCase();
				const matchTerm = !searchTerm || (p.name || '').toLowerCase().includes(searchTerm);
				return matchCat && matchTerm;
			})
			.slice(0, 4);

		grid.innerHTML = list.length
			? list
				.map(
					(p, i) => `
					<button type="button" class="card" data-id="${escapeHtml(p.id)}" style="animation-delay:${i * 60}ms;cursor:pointer;">
						<span>${escapeHtml(p.name)}</span>
						<div class="im"><img src="${escapeHtml(p.photo || '../assets/product.svg')}" alt="${escapeHtml(p.name)}" loading="lazy"></div>
						<b>${peso(p.price)}</b>
					</button>`
				)
				.join('')
			: '<p class="empty">No products match. Try another category or search.</p>';
	}

	// Clicking a card in #grid navigates to that product's page
	$('#grid')?.addEventListener('click', (e) => {
		const card = e.target.closest('.card[data-id]');
		if (!card) return;
		location.href = `product.html?id=${encodeURIComponent(card.dataset.id)}`;
	});

	/* ---------- search bar integration ---------- */
	document.addEventListener('bi:search', (e) => {
		e.preventDefault();
		location.href = 'products.html' + (e.detail?.query ? '?q=' + encodeURIComponent(e.detail.query) : '');
	});

	const q0 = new URLSearchParams(location.search).get('q');
	if (q0) {
		searchTerm = q0.toLowerCase();
		if ($('#bi-search-input')) $('#bi-search-input').value = q0;
	}

    /* ---------- accordions (Description & Ratings) ---------- */
	document.addEventListener('click', (e) => {
		const btn = e.target.closest('.acc-h');
		if (!btn) return;

		const acc = btn.closest('.acc');
		if (!acc) return;

		const isOpen = acc.classList.toggle('open');
		btn.setAttribute('aria-expanded', String(isOpen));
	});

	/* ---------- load live products ---------- */
	async function loadProductData() {
		try {
			const res = await fetch('/api/products/public');
			if (!res.ok) throw new Error('Failed to load products');
			const { products = [] } = await res.json();
			allProducts = products;

			if (productId) {
				const found = allProducts.find((p) => String(p.id) === String(productId));
				if (found) {
					injectProduct(found);
				} else {
					if ($('#productName')) $('#productName').textContent = 'Product not found';
					if ($('#crumbName')) $('#crumbName').textContent = 'Not found';
					if ($('#productDesc')) $('#productDesc').textContent = 'This product may be unavailable or removed.';
				}
			} else if (allProducts.length) {
				injectProduct(allProducts[0]);
			}

			renderChips();
			renderGrid();
		} catch (err) {
			console.error('Failed to load product data:', err);
			if ($('#productName')) $('#productName').textContent = 'Could not load product';
		}
	}

	loadProductData();
})();