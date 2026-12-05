'use strict';
/* Ben Ibe Flowers - cart page (html/cart.html). Frontend demo only.
   Reads and writes the same cart the product page and the "+" buttons use (localStorage key benibe-cart).
   Item shape: { name, price, qty, img?, options?, dedication?, note?, address?, photo? }. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const CART_KEY = 'benibe-cart';
  const peso = n => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  const load = () => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } };
  const save = c => { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) { /* storage blocked */ } };
  let items = load(), first = true; // the fade-in plays on the first draw only, not on every quantity click

  function lines(i) {
    return [...(i.options || []), i.dedication && 'Dedication: ' + i.dedication, i.note && 'Note: ' + i.note, i.photo && 'Photo: ' + i.photo, i.address && 'Deliver to: ' + i.address].filter(Boolean);
  }

  function render() {
    const count = items.reduce((n, i) => n + i.qty, 0), sub = items.reduce((s, i) => s + i.price * i.qty, 0);
    BenIbeShell.setCartCount(count);
    $('#cartCount').textContent = count ? `(${count} item${count === 1 ? '' : 's'})` : '';
    $('#sumItems').textContent = count;
    $('#sumSub').textContent = peso(sub);
    $('#clearCart').hidden = !items.length;
    $('#checkoutBtn').setAttribute('aria-disabled', !items.length);
    $('#checkoutBtn').tabIndex = items.length ? 0 : -1;

    $('#cartList').innerHTML = items.length ? items.map((i, n) => `
      <article class="cart-item${first ? ' is-new' : ''}" style="animation-delay:${n * 60}ms" data-i="${n}">
        <img src="${esc(i.img || (n % 2 ? '../assets/bouquet-2.svg' : '../assets/bouquet-1.svg'))}" alt="${esc(i.name)}">
        <div>
          <h3>${esc(i.name)}</h3>
          ${lines(i).map(l => `<p>${esc(l)}</p>`).join('')}
          <div class="cart-qty" role="group" aria-label="Quantity of ${esc(i.name)}">
            <button type="button" data-act="minus" aria-label="Decrease quantity"${i.qty <= 1 ? ' disabled' : ''}>−</button>
            <output aria-live="polite">${i.qty}</output>
            <button type="button" data-act="plus" aria-label="Increase quantity"${i.qty >= 99 ? ' disabled' : ''}>+</button>
          </div>
        </div>
        <div class="cart-price">
          <div><b>${peso(i.price * i.qty)}</b>${i.qty > 1 ? `<small>${peso(i.price)} each</small>` : ''}</div>
          <button type="button" class="cart-remove" data-act="remove" aria-label="Remove ${esc(i.name)} from cart">Remove</button>
        </div>
      </article>`).join('')
      : '<div class="cart-empty"><p>Your cart is empty.</p><a class="obtn" href="products.html">Browse Products</a></div>';
  }

  $('#cartList').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const n = +b.closest('.cart-item').dataset.i, it = items[n]; if (!it) return;
    if (b.dataset.act === 'plus') it.qty = Math.min(99, it.qty + 1);
    else if (b.dataset.act === 'minus') it.qty = Math.max(1, it.qty - 1);
    else { items.splice(n, 1); BenIbeShell.toast('Removed from cart'); }
    save(items); render();
  });

  $('#clearCart').addEventListener('click', () => {
    if (!items.length) return;
    items = []; save(items); render(); BenIbeShell.toast('Cart cleared');
  });

  $('#checkoutBtn').addEventListener('click', e => { if (!items.length) e.preventDefault(); });

  // keep the page right if the cart changes in another tab
  addEventListener('storage', e => { if (e.key === CART_KEY) { items = load(); render(); } });

  render(); first = false;
})();
