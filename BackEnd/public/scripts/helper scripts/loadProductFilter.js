'use strict';

(() => {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const escapeHtml = (str) =>
    String(str ?? '').replace(/[&<>"]/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;'
    }[c]));

  const filterBox = $('#filters');
  const filterToggle = $('#filter-toggle');
  if (!filterBox) return;

  const FILTER_COLORS = ['Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'White', 'Black'];
  const params = new URLSearchParams(location.search);

  const state = {
    query: (params.get('q') || '').trim().toLowerCase(),
    minPrice: 0,
    maxPrice: Infinity,
    sliderMax: 5000,
    colors: new Set(),
    categories: new Set(),
    minRating: 0
  };

  const catParam = (params.get('category') || '').trim();
  if (catParam) state.categories.add(catParam);

  if (state.query && $('#bi-search-input')) {
    $('#bi-search-input').value = params.get('q') || '';
  }

  filterToggle?.addEventListener('click', () => {
    const open = filterBox.classList.toggle('open');
    filterToggle.setAttribute('aria-expanded', String(open));
    filterToggle.textContent = open ? 'Hide filters' : 'Show filters';
  });

  const triggerFilter = () => window.BenIbeCatalog?.applyFilters(state);

  // Build category tree dynamically from live DB products
  function buildCategoryTree(products) {
    const map = new Map();

    products.forEach((p) => {
      const cat = (p.category || '').trim();
      const sub = (p.subcategory || p.sub_category || '').trim();
      if (!cat) return;

      if (!map.has(cat)) map.set(cat, new Set());
      if (sub) map.get(cat).add(sub);
    });

    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, subSet]) => ({
        name,
        subs: [...subSet].sort((a, b) => a.localeCompare(b))
      }));
  }

  function renderFilterUI(products = []) {
    const prices = products.map((p) => Number(p.price || 0)).filter((n) => n > 0);
    state.sliderMax = prices.length ? Math.ceil(Math.max(...prices) / 100) * 100 : 5000;
    if (state.maxPrice === Infinity || state.maxPrice > state.sliderMax) {
      state.maxPrice = state.sliderMax;
    }

    const categoryTree = buildCategoryTree(products);
    const isChecked = (val) => [...state.categories].some((x) => x.toLowerCase() === val.toLowerCase());

    filterBox.innerHTML = `
      <h2>Filter</h2>

      <div class="f-group">
        <div class="f-row">
          <h3>Price Range</h3>
          <span id="priceRangeVal">₱${state.minPrice}–${state.maxPrice}</span>
        </div>
        <div class="dual">
          <div class="track">
            <div class="fill" id="priceFill"></div>
          </div>
          <input type="range" id="priceMin" min="0" max="${state.sliderMax}" step="50" value="${state.minPrice}">
          <input type="range" id="priceMax" min="0" max="${state.sliderMax}" step="50" value="${state.maxPrice}">
        </div>
      </div>

      <div class="f-group">
        <h3>Colors</h3>
        ${FILTER_COLORS.map((c) => `
          <label class="chk">
            <input type="checkbox" name="color" value="${c}" ${state.colors.has(c) ? 'checked' : ''}>
            <span>${c}</span>
          </label>
        `).join('')}
      </div>

      <div class="f-group">
        <h3>Categories</h3>
        ${categoryTree.length
          ? categoryTree.map((cat) => `
              <label class="chk ${cat.subs.length ? 'parent' : ''}">
                <input type="checkbox" name="category" value="${escapeHtml(cat.name)}" ${cat.subs.length ? `data-parent="${escapeHtml(cat.name)}"` : ''} ${isChecked(cat.name) ? 'checked' : ''}>
                <span>${escapeHtml(cat.name)}</span>
              </label>
              ${cat.subs.length ? `
                <div class="subs" data-subs-for="${escapeHtml(cat.name)}">
                  ${cat.subs.map((sub) => `
                    <label class="chk">
                      <input type="checkbox" name="category" value="${escapeHtml(sub)}" data-sub-of="${escapeHtml(cat.name)}" ${isChecked(sub) ? 'checked' : ''}>
                      <span>${escapeHtml(sub)}</span>
                    </label>
                  `).join('')}
                </div>
              ` : ''}
            `).join('')
          : '<p class="empty">No categories yet.</p>'
        }
      </div>

      <div class="f-group">
        <h3>Minimum Rating</h3>
        ${[4, 3, 2, 1].map((r) => `
          <label class="chk">
            <input type="radio" name="rating" value="${r}" ${state.minRating === r ? 'checked' : ''}>
            <span>${r}+ <span class="stars">${'★'.repeat(r)}</span></span>
          </label>
        `).join('')}
      </div>

      <div class="f-group">
        <button type="button" id="clearFilters">Clear all filters</button>
      </div>
    `;

    bindFilters();
    triggerFilter();
  }

  function bindFilters() {
    $$('input[name="color"]', filterBox).forEach((el) => {
      el.addEventListener('change', () => {
        el.checked ? state.colors.add(el.value) : state.colors.delete(el.value);
        triggerFilter();
      });
    });

    $$('input[data-parent]', filterBox).forEach((parentEl) => {
      parentEl.addEventListener('change', () => {
        const parentName = parentEl.dataset.parent;
        const subs = $$(`input[data-sub-of="${CSS.escape(parentName)}"]`, filterBox);

        parentEl.indeterminate = false;
        parentEl.checked ? state.categories.add(parentName) : state.categories.delete(parentName);
        subs.forEach((subEl) => {
          subEl.checked = parentEl.checked;
          subEl.checked ? state.categories.add(subEl.value) : state.categories.delete(subEl.value);
        });
        triggerFilter();
      });
    });

    $$('input[name="category"]:not([data-parent])', filterBox).forEach((el) => {
      el.addEventListener('change', () => {
        el.checked ? state.categories.add(el.value) : state.categories.delete(el.value);

        const parentName = el.dataset.subOf;
        if (parentName) {
          const parentEl = $(`input[data-parent="${CSS.escape(parentName)}"]`, filterBox);
          const subs = $$(`input[data-sub-of="${CSS.escape(parentName)}"]`, filterBox);
          const checkedCount = subs.filter((s) => s.checked).length;

          if (parentEl) {
            parentEl.checked = checkedCount === subs.length;
            parentEl.indeterminate = checkedCount > 0 && checkedCount < subs.length;
          }
        }
        triggerFilter();
      });
    });

    $$('input[name="rating"]', filterBox).forEach((el) => {
      el.addEventListener('change', () => {
        state.minRating = Number(el.value) || 0;
        triggerFilter();
      });
    });

    const minEl = $('#priceMin', filterBox);
    const maxEl = $('#priceMax', filterBox);
    const fillEl = $('#priceFill', filterBox);
    const priceLabel = $('#priceRangeVal', filterBox);

    function syncDualRange(changed) {
      if (!minEl || !maxEl) return;
      let minVal = Number(minEl.value);
      let maxVal = Number(maxEl.value);

      if (minVal > maxVal) {
        if (changed === minEl) minEl.value = minVal = maxVal;
        else maxEl.value = maxVal = minVal;
      }

      state.minPrice = minVal;
      state.maxPrice = maxVal;

      if (fillEl) {
        fillEl.style.left = (minVal / state.sliderMax) * 100 + '%';
        fillEl.style.right = 100 - (maxVal / state.sliderMax) * 100 + '%';
      }
      if (priceLabel) priceLabel.textContent = `₱${minVal}–${maxVal}`;
      triggerFilter();
    }

    minEl?.addEventListener('input', () => syncDualRange(minEl));
    maxEl?.addEventListener('input', () => syncDualRange(maxEl));

    $('#clearFilters', filterBox)?.addEventListener('click', () => {
      state.colors.clear();
      state.categories.clear();
      state.minRating = 0;
      state.minPrice = 0;
      state.maxPrice = state.sliderMax;
      state.query = '';

      $$('input[type="checkbox"], input[type="radio"]', filterBox).forEach((el) => {
        el.checked = false;
        el.indeterminate = false;
      });
      if (minEl) minEl.value = 0;
      if (maxEl) maxEl.value = state.sliderMax;
      syncDualRange();
    });
  }

  document.addEventListener('bi:search', (e) => {
    e.preventDefault();
    state.query = (e.detail?.query || '').trim().toLowerCase();
    triggerFilter();
  });

  document.addEventListener('bi:products-loaded', (e) => {
    renderFilterUI(e.detail?.products || []);
  });

  const existing = window.BenIbeCatalog?.getProducts?.();
  if (existing?.length) renderFilterUI(existing);
})();