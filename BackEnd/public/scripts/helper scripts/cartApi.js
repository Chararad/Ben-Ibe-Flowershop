'use strict';

(() => {
	const CART_KEY = 'benibe-cart';

	/* ---------- local storage helpers ---------- */
	function loadLocal() {
		try {
			return JSON.parse(localStorage.getItem(CART_KEY)) || [];
		} catch (e) {
			return [];
		}
	}

	function saveLocal(items) {
		try {
			localStorage.setItem(CART_KEY, JSON.stringify(items));
		} catch (e) {
			/* storage blocked */
		}
		updateBadge(items);
	}

	function updateBadge(items) {
		const count = items.reduce((n, i) => n + Number(i.qty || 1), 0);
		window.BenIbeShell?.setCartCount?.(count);
	}

	/* ---------- auth hook ---------- */
	function getAuthToken() {
		return localStorage.getItem('token') || localStorage.getItem('access_token') || localStorage.getItem('sb-access-token') || '';
	}

	function isLoggedIn() {
		return Boolean(window.BenIbeShell?.isLoggedIn?.() || getAuthToken());
	}

	async function apiFetch(path, options = {}) {
		const token = getAuthToken();
		const res = await fetch(`/api/cart${path}`, {
			credentials: 'include',
			...options,
			headers: {
				'Content-Type': 'application/json',
				...(token ? { Authorization: `Bearer ${token}` } : {}),
				...(options.headers || {})
			}
		});
		if (!res.ok) throw new Error(`Cart API error (${res.status})`);
		return res.status === 204 ? null : res.json();
	}

	/* ---------- public API ---------- */
	async function getCart() {
		if (isLoggedIn()) {
			try {
				const data = await apiFetch('');
				const items = Array.isArray(data) ? data : (data?.items || []);
				localStorage.removeItem(CART_KEY);
				updateBadge(items);
				return items;
			} catch (err) {
				console.error('getCart DB error:', err);
				return [];
			}
		}

		const items = loadLocal();
		updateBadge(items);
		return items;
	}

	async function addItem(item) {
		const qty = Math.min(99, Math.max(1, Number(item.qty || 1)));
		const normalized = {
			id: String(item.id || item.product_id || ''),
			name: item.name || 'Product',
			price: Number(item.price || 0),
			photo: item.photo || item.img || '../assets/product.svg',
			qty,
			options: Array.isArray(item.options) ? item.options : [],
			dedication: item.dedication || '',
			note: item.note || '',
			address: item.address || '',
			referencePhoto: item.referencePhoto || ''
		};

		if (isLoggedIn()) {
			try {
				const data = await apiFetch('/items', {
					method: 'POST',
					body: JSON.stringify(normalized)
				});
				const items = Array.isArray(data) ? data : (data?.items || []);
				localStorage.removeItem(CART_KEY);
				updateBadge(items);
				return items;
			} catch (err) {
				console.error('addItem DB error:', err);
				throw err;
			}
		}

		const items = loadLocal();
		const optsKey = JSON.stringify(normalized.options);
		const existing = items.find(
			(x) =>
				String(x.id || '') === normalized.id &&
				JSON.stringify(x.options || []) === optsKey &&
				(x.dedication || '') === normalized.dedication &&
				(x.note || '') === normalized.note
		);

		if (existing) {
			existing.qty = Math.min(99, Number(existing.qty || 1) + qty);
		} else {
			items.push(normalized);
		}

		saveLocal(items);
		return items;
	}

	async function updateQty(index, qty, cartItemId = null) {
		const safeQty = Math.min(99, Math.max(1, Number(qty || 1)));

		if (isLoggedIn()) {
			try {
				let id = cartItemId;
				if (!id) {
					const current = await getCart();
					id = current[index]?.cart_item_id || current[index]?.id;
				}
				if (!id) return [];
				const data = await apiFetch(`/items/${encodeURIComponent(id)}`, {
					method: 'PATCH',
					body: JSON.stringify({ qty: safeQty })
				});
				const items = Array.isArray(data) ? data : (data?.items || []);
				updateBadge(items);
				return items;
			} catch (err) {
				console.error('updateQty DB error:', err);
				throw err;
			}
		}

		const items = loadLocal();
		if (!items[index]) return items;
		items[index].qty = safeQty;
		saveLocal(items);
		return items;
	}

	async function removeItem(index, cartItemId = null) {
		if (isLoggedIn()) {
			try {
				let id = cartItemId;
				if (!id) {
					const current = await getCart();
					id = current[index]?.cart_item_id || current[index]?.id;
				}
				if (!id) return [];
				const data = await apiFetch(`/items/${encodeURIComponent(id)}`, {
					method: 'DELETE'
				});
				const items = Array.isArray(data) ? data : (data?.items || []);
				updateBadge(items);
				return items;
			} catch (err) {
				console.error('removeItem DB error:', err);
				throw err;
			}
		}

		const items = loadLocal();
		items.splice(index, 1);
		saveLocal(items);
		return items;
	}

	async function clearCart() {
		if (isLoggedIn()) {
			try {
				await apiFetch('', { method: 'DELETE' });
				localStorage.removeItem(CART_KEY);
				updateBadge([]);
				return [];
			} catch (err) {
				console.error('clearCart DB error:', err);
				throw err;
			}
		}
		saveLocal([]);
		return [];
	}

	/* ---------- hybrid sync hooks ---------- */
	async function syncCartOnLogin() {
		const localItems = loadLocal();
		if (!localItems.length) return getCart();
		try {
			await apiFetch('/merge', {
				method: 'POST',
				body: JSON.stringify({ items: localItems })
			});
			localStorage.removeItem(CART_KEY);
		} catch (err) {
			console.error('syncCartOnLogin error:', err);
		}
		return getCart();
	}

	function clearLocalCart() {
		localStorage.removeItem(CART_KEY);
		updateBadge([]);
	}

	/* ---------- expose globally ---------- */
	window.cartApi = {
		getCart,
		addItem,
		updateQty,
		removeItem,
		clearCart,
		syncCartOnLogin,
		clearLocalCart
	};

	window.cartAdd = addItem;
})();