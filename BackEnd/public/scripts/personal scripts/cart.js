'use strict';

(() => {
	const $ = (s, r = document) => r.querySelector(s);
	const CART_KEY = 'benibe-cart';
	const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
	const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

	const notify = (msg, type = 'info') => {
		if (window.showToast) window.showToast(msg, type);
		else if (window.toast) window.toast(msg);
		else window.BenIbeShell?.toast?.(msg);
	};

	const loadLocal = () => {
		try {
			return JSON.parse(localStorage.getItem(CART_KEY)) || [];
		} catch (e) {
			return [];
		}
	};

	let items = [];
	let first = true;

	function lines(i) {
		return [
			...(i.options || []),
			i.dedication && 'Dedication: ' + i.dedication,
			i.note && 'Note: ' + i.note,
			i.referencePhoto && 'Photo: ' + i.referencePhoto,
			i.address && 'Deliver to: ' + i.address
		].filter(Boolean);
	}

	function render() {
		const count = items.reduce((n, i) => n + Number(i.qty || 1), 0);
		const sub = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 1), 0);

		window.BenIbeShell?.setCartCount?.(count);
		if ($('#cartCount')) $('#cartCount').textContent = count ? `(${count} item${count === 1 ? '' : 's'})` : '';
		if ($('#sumItems')) $('#sumItems').textContent = count;
		if ($('#sumSub')) $('#sumSub').textContent = peso(sub);
		if ($('#clearCart')) $('#clearCart').hidden = !items.length;

		const checkoutBtn = $('#checkoutBtn');
		if (checkoutBtn) {
			checkoutBtn.setAttribute('aria-disabled', String(!items.length));
			checkoutBtn.tabIndex = items.length ? 0 : -1;
		}

		const cartList = $('#cartList');
		if (!cartList) return;

		cartList.innerHTML = items.length
			? items.map((i, n) => `
				<article class="cart-item${first ? ' is-new' : ''}" style="animation-delay:${n * 60}ms" data-i="${n}">
					<img src="${esc(i.photo || i.img || '../assets/product.svg')}" alt="${esc(i.name)}">
					<div>
						<h3>${esc(i.name)}</h3>
						${lines(i).map((l) => `<p>${esc(l)}</p>`).join('')}
						<div class="cart-qty" role="group" aria-label="Quantity of ${esc(i.name)}">
							<button type="button" data-act="minus" aria-label="Decrease quantity"${i.qty <= 1 ? ' disabled' : ''}>−</button>
							<output aria-live="polite">${i.qty}</output>
							<button type="button" data-act="plus" aria-label="Increase quantity"${i.qty >= 99 ? ' disabled' : ''}>+</button>
						</div>
					</div>
					<div class="cart-price">
						<div><b>${peso(Number(i.price || 0) * Number(i.qty || 1))}</b>${i.qty > 1 ? `<small>${peso(i.price)} each</small>` : ''}</div>
						<button type="button" class="cart-remove" data-act="remove" aria-label="Remove ${esc(i.name)} from cart">Remove</button>
					</div>
				</article>`).join('')
			: '<div class="cart-empty"><p>Your cart is empty.</p><a class="obtn" href="products.html">Browse Products</a></div>';
	}

	async function syncFromApi() {
		if (window.cartApi?.getCart) {
			items = await window.cartApi.getCart();
		} else {
			items = loadLocal();
		}
		render();
		first = false;
	}

	const qtyTimers = new Map();
	const qtySeq = new Map();

	function scheduleQtySync(index, cartItemId, targetQty, snapshot) {
		const key = String(cartItemId ?? index);
		const seq = (qtySeq.get(key) || 0) + 1;
		qtySeq.set(key, seq);

		clearTimeout(qtyTimers.get(key));
		const timer = setTimeout(async () => {
			try {
				const serverItems = await window.cartApi.updateQty(index, targetQty, cartItemId);
				if (qtySeq.get(key) !== seq) return;
				if (Array.isArray(serverItems) && serverItems.length) {
					items = serverItems;
					render();
				}
			} catch (err) {
				if (qtySeq.get(key) !== seq) return;
				items = snapshot;
				render();
				notify('Could not update cart', 'error');
			}
		}, 250);

		qtyTimers.set(key, timer);
	}

	$('#cartList')?.addEventListener('click', async (e) => {
		const b = e.target.closest('[data-act]');
		if (!b) return;
		const n = +b.closest('.cart-item').dataset.i;
		const it = items[n];
		if (!it) return;

		const act = b.dataset.act;
		const cartItemId = it.cart_item_id || null;
		const key = String(cartItemId ?? n);
		const snapshot = items.map((x) => ({ ...x }));

		if (act === 'plus' || act === 'minus') {
			it.qty = act === 'plus'
				? Math.min(99, Number(it.qty) + 1)
				: Math.max(1, Number(it.qty) - 1);
			render();
			scheduleQtySync(n, cartItemId, it.qty, snapshot);
			return;
		}

		clearTimeout(qtyTimers.get(key));
		qtySeq.set(key, (qtySeq.get(key) || 0) + 1);

		items.splice(n, 1);
		notify('Removed from cart');
		render();

		try {
			const serverItems = await window.cartApi.removeItem(n, cartItemId);
			if (Array.isArray(serverItems)) {
				items = serverItems;
				render();
			}
		} catch (err) {
			items = snapshot;
			render();
			notify('Could not update cart', 'error');
		}
	});

	$('#clearCart')?.addEventListener('click', async () => {
		if (!items.length) return;
		try {
			items = await window.cartApi.clearCart();
		} catch (err) {
			notify('Could not clear cart', 'error');
			return;
		}
		render();
		notify('Cart cleared');
	});

	$('#checkoutBtn')?.addEventListener('click', (e) => {
		if (!items.length) e.preventDefault();
	});

	addEventListener('storage', (e) => {
		if (e.key === CART_KEY) syncFromApi();
	});

	addEventListener('cart:updated', (e) => {
        
		if (Array.isArray(e.detail?.items)) {
			items = e.detail.items;
			render();
		} else {
			syncFromApi();
		}

	});

     document.addEventListener('bi:auth-ready', () => {
            syncFromApi();
     });

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', syncFromApi);
	} else {
		syncFromApi();
	}

})();