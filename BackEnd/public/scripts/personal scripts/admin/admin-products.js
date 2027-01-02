'use strict';

// ==========================================
// 1. Helpers & Constants
// ==========================================
const $ = (selector) => document.querySelector(selector);

const escapeHtml = (str) =>
    String(str ?? '').replace(/[&<>"]/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;'
    }[ch]));

const formatPeso = (num) => '₱' + Number(num || 0).toLocaleString('en-PH');
const formatProductId = (id) => `#PRD-${String(id ?? 0).padStart(3, '0')}`;
const formatItemId = (num) => `#ITM-${String(num ?? 0).padStart(3, '0')}`;

const LIMIT = 7;
const SIZES = ['Small', 'Medium', 'Large'];
const COLORS = ['Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'White', 'Black'];

const ICONS = {
    edit: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/><path d="m14.5 6.5 3 3"/></svg>`,
    del: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>`
};

// Local UI state
const state = {
    products: [],
    categories: [],
    flowers: [],
    showAllProducts: false,
    showAllFlowers: false
};

// ==========================================
// 2. Data Loading
// ==========================================
async function loadCategories() {
    try {
        const res = await fetch('/api/products/categories', {
            credentials: 'include'
        });
        if (!res.ok) return;

        const { categories } = await res.json();
        state.categories = categories || [];
        renderCategories();

        const optionsHtml =
            '<option value="">All</option>' +
            state.categories
                .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`)
                .join('');

        // Populate both Products (#fP) and Restock (#fI) filter dropdowns
        const filterSelect = $('#fP');
        if (filterSelect) filterSelect.innerHTML = optionsHtml;

        const restockFilter = $('#fI');
        if (restockFilter) restockFilter.innerHTML = optionsHtml;
    } catch (err) {
        console.error('Failed to load categories:', err);
    }
}

async function loadProducts() {
    try {
        const res = await fetch('/api/products', {
            credentials: 'include'
        });
        if (!res.ok) return;

        const { products } = await res.json();
        state.products = products || [];
        renderProducts();
    } catch (err) {
        console.error('Failed to load products:', err);
    }
}

async function loadFlowers() {
    try {
        const res = await fetch('/api/products/flowers', {
            credentials: 'include'
        });
        if (!res.ok) return;

        const { flowers } = await res.json();
        state.flowers = flowers || [];
        renderFlowers();
    } catch (err) {
        console.error('Failed to load flowers:', err);
    }
}

// ==========================================
// 3. Rendering
// ==========================================
function renderProducts() {
    const categoryFilter = $('#fP')?.value || '';
    const searchQuery = ($('#adminSearch')?.value || '').trim().toLowerCase();

    const matched = state.products.filter((p) => {
        const matchesCat = !categoryFilter || p.category === categoryFilter;
        const searchable = `${formatProductId(p.id)} ${p.id} ${p.name} ${p.type || ''} ${p.color || ''} ${p.category} ${p.size || ''}`.toLowerCase();
        const matchesSearch = !searchQuery || searchable.includes(searchQuery);
        return matchesCat && matchesSearch;
    });

    const shown = state.showAllProducts ? matched : matched.slice(0, LIMIT);
    const tbody = $('#pBody');
    if (!tbody) return;

    if (shown.length === 0) {
        const msg = state.products.length
            ? 'No matching products.'
            : 'No products yet. Use “+ New product” to add one.';
        tbody.innerHTML = `<tr class="empty-row"><td colspan="11">${msg}</td></tr>`;
    } else {
        tbody.innerHTML = shown.map((r) => `
            <tr>
                <td class="pid">${formatProductId(r.id)}</td>
                <td>${escapeHtml(r.name)}</td>
                <td>${r.stock ?? 0}</td>
                <td>${escapeHtml(r.size || '—')}</td>
                <td>${formatPeso(r.price)}</td>
                <td>${escapeHtml(r.category)}</td>
                <td>${r.type ? escapeHtml(r.type) : '<span class="none">—</span>'}</td>
                <td>
                    ${r.photo
                        ? `<button type="button" class="link-btn" data-act="preview" data-id="${escapeHtml(r.id)}">Attached</button>`
                        : '<span class="none">None</span>'}
                </td>
                <td>${r.description ? 'Attached' : '<span class="none">None</span>'}</td>
                <td class="ctr">
                    <button type="button" class="ib" data-act="edit" data-id="${escapeHtml(r.id)}" aria-label="Edit ${escapeHtml(r.name)}">${ICONS.edit}</button>
                </td>
                <td class="ctr">
                    <button type="button" class="ib" data-act="del" data-id="${escapeHtml(r.id)}" aria-label="Delete ${escapeHtml(r.name)}">${ICONS.del}</button>
                </td>
            </tr>
        `).join('');
    }

    const countEl = $('#cntP');
    if (countEl) countEl.textContent = `${shown.length} of ${state.products.length} products`;

    const viewAllBtn = $('#vallP');
    if (viewAllBtn) {
        viewAllBtn.hidden = matched.length <= LIMIT;
        viewAllBtn.textContent = state.showAllProducts ? 'Show fewer ←' : 'View All Products →';
    }
}

function renderCategories() {
    const tbody = $('#cBody');
    if (!tbody) return;

    if (!state.categories.length) {
        tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No categories yet. Use “+ New category” to add one.</td></tr>`;
    } else {
        tbody.innerHTML = state.categories.map((c) => `
            <tr>
                <td class="pid">#CAT-${String(c.category_id).padStart(3, '0')}</td>
                <td>${escapeHtml(c.name)}</td>
                <td>${c.description ? escapeHtml(c.description) : '<span class="none">None</span>'}</td>
                <td>
                    <span class="${Number(c.is_active) === 1 ? '' : 'none'}">
                        ${Number(c.is_active) === 1 ? 'Active' : 'Inactive'}
                    </span>
                </td>
                <td class="ctr">
                    <button type="button" class="ib" data-edit-cat="${c.category_id}" aria-label="Edit ${escapeHtml(c.name)}">${ICONS.edit}</button>
                </td>
                <td class="ctr">
                    <button type="button" class="ib" data-del-cat="${c.category_id}" aria-label="Delete ${escapeHtml(c.name)}">${ICONS.del}</button>
                </td>
            </tr>
        `).join('');
    }

    const countEl = $('#cntC');
    if (countEl) countEl.textContent = `${state.categories.length} categories`;
}

function renderFlowers() {
    const categoryFilter = $('#fI')?.value || '';
    const searchQuery = ($('#adminSearch')?.value || '').trim().toLowerCase();

    const matched = state.flowers.filter((f) => {
        const matchesCat = !categoryFilter || f.category === categoryFilter;
        const typeLabel = `${f.color_name ? f.color_name + ' ' : ''}${f.flower_name}`;
        const searchable = `${formatItemId(f.item_no)} ${typeLabel} ${f.category}`.toLowerCase();
        const matchesSearch = !searchQuery || searchable.includes(searchQuery);
        return matchesCat && matchesSearch;
    });

    const shown = matched.slice(0, LIMIT);

    const tbody = $('#iBody');
    if (!tbody) return;

    if (!shown.length) {
        const msg = state.flowers.length
            ? 'No matching items.'
            : 'No flower items yet. Use “+ New item” to add one.';
        tbody.innerHTML = `<tr class="empty-row"><td colspan="7">${msg}</td></tr>`;
    } else {
        tbody.innerHTML = shown.map((f) => {
            const typeLabel = `${f.color_name ? f.color_name + ' ' : ''}${f.flower_name}`;
            const isLowStock = Number(f.stock) < 35;

            return `
                <tr>
                    <td class="pid">${formatItemId(f.item_no)}</td>
                    <td>${escapeHtml(typeLabel)}</td>
                    <td style="${isLowStock ? 'color:#d93025; font-weight:600;' : ''}">${f.stock ?? 0}</td>
                    <td>${escapeHtml(f.category)}</td>
                    <td>
                        ${f.photo
                            ? `<button type="button" class="link-btn" data-flower-act="preview" data-id="${escapeHtml(f.id)}">Attached</button>`
                            : '<span class="none">None</span>'}
                    </td>
                    <td class="ctr">
                        <button type="button" class="ib" data-flower-act="edit" data-id="${escapeHtml(f.id)}" aria-label="Edit ${escapeHtml(typeLabel)}">${ICONS.edit}</button>
                    </td>
                    <td class="ctr">
                        <button type="button" class="ib" data-flower-act="del" data-id="${escapeHtml(f.id)}" aria-label="Delete ${escapeHtml(typeLabel)}">${ICONS.del}</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    const countEl = $('#cntI');
    if (countEl) countEl.textContent = `${shown.length} of ${state.flowers.length} items`;

    const viewAllBtn = $('#vallI');
    if (viewAllBtn) {
        viewAllBtn.hidden = matched.length <= LIMIT;
        viewAllBtn.textContent = `View All Items (${matched.length}) →`;
    }
}

// ==========================================
// 4. Form Field & Validation Helpers
// ==========================================
function setFieldError(id, message) {
    const errEl = $('#' + id + 'E');
    if (errEl) errEl.textContent = message;

    const inputEl = $('#' + id);
    if (inputEl) inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');

    return !message;
}

function inputField(id, label, attrs = '', value = '') {
    return `
        <div class="m-field">
            <label for="${id}">${label}</label>
            <input id="${id}" value="${escapeHtml(value)}" ${attrs}>
            <p class="err" id="${id}E" role="alert"></p>
        </div>
    `;
}

function selectField(id, label, options, current) {
    const optsHtml = options
        .map((opt) => `<option value="${escapeHtml(opt)}" ${opt === current ? 'selected' : ''}>${escapeHtml(opt)}</option>`)
        .join('');
    return `
        <div class="m-field">
            <label for="${id}">${label}</label>
            <select id="${id}">${optsHtml}</select>
            <p class="err" id="${id}E" role="alert"></p>
        </div>
    `;
}

function fileField(id, hasExisting) {
    const note = hasExisting ? '(currently attached – choose a file to replace it)' : '(optional)';
    return `
        <div class="m-field">
            <label for="${id}">Photo ${note}</label>
            <input id="${id}" type="file" accept="image/*">
            <p class="err" id="${id}E" role="alert"></p>
        </div>
    `;
}

function validateFile(id) {
    const file = $('#' + id)?.files?.[0];
    if (!file) return true;
    const isValid = file.type.startsWith('image/') && file.size <= 2 * 1024 * 1024;
    return setFieldError(id, isValid ? '' : 'Choose an image under 2 MB.');
}

// ==========================================
// 5. Modal Open / Close Helpers
// ==========================================
function openModal(title, bodyHtml, actions = []) {
    const modal = $('#modal');
    if (!modal) return;

    $('#mTitle').textContent = title;
    $('#mBody').innerHTML = bodyHtml;

    const actionsEl = $('#mActions');
    actionsEl.innerHTML = '';

    actions.forEach(({ label, dark, keep, fn }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = dark ? 'btn dark' : 'btn';
        btn.textContent = label;
        btn.addEventListener('click', () => {
            if (fn) fn(btn);
            if (!keep) closeModal();
        });
        actionsEl.appendChild(btn);
    });

    modal.hidden = false;

    const firstInput = $('#mBody input, #mBody select');
    if (firstInput) firstInput.focus();
}

function closeModal() {
    const modal = $('#modal');
    if (modal) modal.hidden = true;
}

$('#modal')?.addEventListener('click', (e) => {
    if (e.target.hasAttribute('data-close')) closeModal();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#modal') && !$('#modal').hidden) {
        closeModal();
    }
});

// ==========================================
// 6. Modals (Product & Flower)
// ==========================================
function openProductModal(product = null) {
    const isEdit = Boolean(product);
    const title = isEdit ? `Edit product ${formatProductId(product.id)}` : 'New product';

    const catSelectHtml = `
        <div class="m-field">
            <label for="pC">Category</label>
            <select id="pC">
                ${state.categories.length
                    ? state.categories
                        .map((c) => `<option value="${c.category_id}" ${c.name === product?.category ? 'selected' : ''}>${escapeHtml(c.name)}</option>`)
                        .join('')
                    : '<option value="">No categories loaded</option>'
                }
            </select>
            <p class="err" id="pCE" role="alert"></p>
        </div>
    `;

    const formHtml = `
        ${inputField('pN', 'Product name', 'maxlength="60"', product?.name)}
        ${catSelectHtml}
        ${inputField('pT', 'Type (main flower, e.g. Pink Rose)', 'maxlength="40"', product?.type)}
        ${selectField('pS', 'Size/Dimension', SIZES, product?.size || 'Medium')}
        ${selectField('pCol', 'Color', ['', ...COLORS], product?.color || '')}
        ${inputField('pP', 'Price (₱)', 'inputmode="decimal" maxlength="9"', product?.price ?? '')}
        ${inputField('pK', 'Stock', 'inputmode="numeric" maxlength="6"', product?.stock ?? 0)}
        ${fileField('pF', Boolean(product?.photo))}
        <div class="m-field">
            <label for="pD">Description</label>
            <textarea id="pD" rows="3" maxlength="500">${escapeHtml(product?.description || '')}</textarea>
            <p class="err" id="pDE" role="alert"></p>
        </div>
    `;

    openModal(title, formHtml, [
        { label: 'Cancel' },
        {
            label: isEdit ? 'Save changes' : 'Add product',
            dark: true,
            keep: true,
            fn: async (saveBtn) => {
                const data = getValidatedProductData();
                if (!data) return;

                saveBtn.disabled = true;
                try {
                    const formData = new FormData();
                    formData.append('category_id', data.categoryId);
                    formData.append('name', data.name);
                    formData.append('description', data.description || '');
                    formData.append('price', data.price);
                    formData.append('stock_quantity', data.stock);
                    formData.append('availability', data.stock > 0 ? 'Available' : 'Out Of Stock');
                    formData.append('color', data.color);

                    if (data.photoFile) {
                        formData.append('photo', data.photoFile);
                    }

                    const url = isEdit ? `/api/products/${product.id}` : '/api/products';
                    const method = isEdit ? 'PUT' : 'POST';

                    const res = await fetch(url, {
                        method,
                        credentials: 'include',
                        body: formData
                    });

                    const result = await res.json();
                    if (!res.ok) {
                        alert(result.message || `Failed to ${isEdit ? 'update' : 'add'} product.`);
                        saveBtn.disabled = false;
                        return;
                    }

                    closeModal();

                    const updatedItem = {
                        id: result.product.product_id,
                        name: result.product.name,
                        stock: result.product.stock_quantity,
                        size: data.size,
                        price: result.product.price,
                        category: data.categoryName,
                        type: data.type,
                        photo: result.product.thumbnail_path,
                        description: result.product.description,
                        color: result.product.color || null
                    };

                    if (isEdit) {
                        const idx = state.products.findIndex((x) => x.id === product.id);
                        if (idx !== -1) state.products[idx] = updatedItem;
                    } else {
                        state.products.unshift(updatedItem);
                    }

                    renderProducts();
                } catch (err) {
                    console.error(`${isEdit ? 'Update' : 'Add'} product failed:`, err);
                    alert('Network error. Please try again.');
                    saveBtn.disabled = false;
                }
            }
        }
    ]);
}

function openFlowerModal(flower = null) {
    const isEdit = Boolean(flower);
    const title = isEdit ? `Edit item ${formatItemId(flower.item_no)}` : 'New item';

    const catSelectHtml = `
        <div class="m-field">
            <label for="flCat">Category</label>
            <select id="flCat">
                <option value="">Uncategorized</option>
                ${state.categories
                    .map((c) => `<option value="${c.category_id}" ${Number(c.category_id) === Number(flower?.category_id) ? 'selected' : ''}>${escapeHtml(c.name)}</option>`)
                    .join('')}
            </select>
        </div>
    `;

    const formHtml = `
        ${inputField('flName', 'Flower name', 'maxlength="60" placeholder="e.g. Carnation, Tulip"', flower?.flower_name)}
        ${inputField('flColor', 'Color (optional)', 'maxlength="40" placeholder="e.g. White, Dark Pink"', flower?.color_name || '')}
        ${catSelectHtml}
        ${inputField('flStock', 'Stems (Stock)', 'inputmode="numeric" maxlength="6"', flower?.stock ?? 0)}
        ${fileField('flPhoto', Boolean(flower?.photo))}
    `;

    openModal(title, formHtml, [
        { label: 'Cancel' },
        {
            label: isEdit ? 'Save changes' : 'Add item',
            dark: true,
            keep: true,
            fn: async (btn) => {
                const name = $('#flName').value.trim();
                const stockRaw = $('#flStock').value.trim();
                const stock = stockRaw === '' ? NaN : Number(stockRaw);

                const isValid = [
                    setFieldError('flName', name.length >= 2 ? '' : 'Enter a flower name (2+ characters).'),
                    setFieldError('flStock', Number.isInteger(stock) && stock >= 0 ? '' : 'Enter a whole number, 0 or more.'),
                    validateFile('flPhoto')
                ].every(Boolean);

                if (!isValid) return;

                btn.disabled = true;
                try {
                    const formData = new FormData();
                    formData.append('flower_name', name);
                    formData.append('color_name', $('#flColor').value.trim());
                    formData.append('category_id', $('#flCat').value);
                    formData.append('stock', stock);

                    const file = $('#flPhoto').files?.[0];
                    if (file) formData.append('photo', file);

                    const url = isEdit ? `/api/products/flowers/${flower.id}` : '/api/products/flowers';
                    const method = isEdit ? 'PUT' : 'POST';

                    const res = await fetch(url, {
                        method,
                        credentials: 'include',
                        body: formData
                    });
                    const result = await res.json();

                    if (!res.ok) {
                        setFieldError('flName', result.message || `Failed to ${isEdit ? 'update' : 'add'} item.`);
                        btn.disabled = false;
                        return;
                    }

                    closeModal();
                    await loadFlowers();
                } catch (err) {
                    console.error('Save flower error:', err);
                    setFieldError('flName', 'Network error. Please try again.');
                    btn.disabled = false;
                }
            }
        }
    ]);
}

function openAllFlowersModal() {
    const rowsHtml = state.flowers.map((f) => {
        const typeLabel = `${f.color_name ? f.color_name + ' ' : ''}${f.flower_name}`;
        const isLowStock = Number(f.stock) < 35;

        return `
            <tr>
                <td class="pid">${formatItemId(f.item_no)}</td>
                <td>${escapeHtml(typeLabel)}</td>
                <td style="${isLowStock ? 'color:#d93025; font-weight:600;' : ''}">${f.stock ?? 0}</td>
                <td>${escapeHtml(f.category)}</td>
                <td>
                    ${f.photo
                        ? `<button type="button" class="link-btn" data-flower-act="preview" data-id="${escapeHtml(f.id)}">Attached</button>`
                        : '<span class="none">None</span>'}
                </td>
                <td class="ctr">
                    <button type="button" class="ib" data-flower-act="edit" data-id="${escapeHtml(f.id)}" aria-label="Edit ${escapeHtml(typeLabel)}">${ICONS.edit}</button>
                </td>
                <td class="ctr">
                    <button type="button" class="ib" data-flower-act="del" data-id="${escapeHtml(f.id)}" aria-label="Delete ${escapeHtml(typeLabel)}">${ICONS.del}</button>
                </td>
            </tr>
        `;
    }).join('');

    openModal(
        `All Restock Items (${state.flowers.length})`,
        `<div style="max-height:60vh; overflow-y:auto;">
            <table class="dt it" style="width:100%;">
                <thead>
                    <tr>
                        <th scope="col">Item ID</th>
                        <th scope="col">Type</th>
                        <th scope="col">Stems</th>
                        <th scope="col">Category</th>
                        <th scope="col">Photo</th>
                        <th scope="col" class="ctr">Edit</th>
                        <th scope="col" class="ctr">Delete</th>
                    </tr>
                </thead>
                <tbody id="iBodyModal">${rowsHtml}</tbody>
            </table>
        </div>`,
        [{ label: 'Close', dark: true }]
    );

    // Wire edit / preview / delete inside the modal too
    $('#iBodyModal')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.ib, .link-btn');
        if (!btn) return;

        const flower = state.flowers.find((f) => String(f.id) === btn.dataset.id);
        if (!flower) return;

        const act = btn.dataset.flowerAct;
        if (act === 'edit') {
            openFlowerModal(flower);
        } else if (act === 'preview' && flower.photo) {
            openModal(
                `${formatItemId(flower.item_no)} — ${flower.flower_name}`,
                `<div style="text-align:center;">
                    <img src="${escapeHtml(flower.photo)}" alt="${escapeHtml(flower.flower_name)}" style="max-width:100%; max-height:60vh; border-radius:8px; object-fit:contain;">
                </div>`,
                [{ label: 'Close', dark: true }]
            );
        } else if (act === 'del') {
            openModal(
                `Delete item ${formatItemId(flower.item_no)}`,
                `<p>Are you sure you want to delete <strong>${escapeHtml(flower.flower_name)}</strong>?</p>
                 <p class="err" id="delFlowerE" role="alert"></p>`,
                [
                    { label: 'Cancel' },
                    {
                        label: 'Delete',
                        dark: true,
                        keep: true,
                        fn: async (delBtn) => {
                            delBtn.disabled = true;
                            try {
                                const res = await fetch(`/api/products/flowers/${flower.id}`, {
                                    method: 'DELETE',
                                    credentials: 'include'
                                });
                                const result = await res.json();
                                if (!res.ok) {
                                    $('#delFlowerE').textContent = result.message || 'Could not delete item.';
                                    delBtn.disabled = false;
                                    return;
                                }
                                closeModal();
                                await loadFlowers();
                            } catch (err) {
                                console.error('Delete flower error:', err);
                                $('#delFlowerE').textContent = 'Network error. Please try again.';
                                delBtn.disabled = false;
                            }
                        }
                    }
                ]
            );
        }
    });
}


// ==========================================
// 7. Form Validation & Extraction
// ==========================================
function getValidatedProductData() {
    const name = $('#pN').value.trim();
    const categoryId = Number($('#pC').value);
    const categoryName = $('#pC').options[$('#pC').selectedIndex]?.text || '';
    const price = parseFloat($('#pP').value);
    const stockRaw = $('#pK').value.trim();
    const stock = stockRaw === '' ? NaN : Number(stockRaw);

    const isValid = [
        setFieldError('pN', name.length >= 2 ? '' : 'Enter a product name (2–60 characters).'),
        setFieldError('pC', categoryId > 0 ? '' : 'Select a category.'),
        setFieldError('pP', price > 0 ? '' : 'Enter a price above 0.'),
        setFieldError('pK', Number.isInteger(stock) && stock >= 0 ? '' : 'Enter a whole number, 0 or more.'),
        validateFile('pF')
    ].every(Boolean);

    if (!isValid) return null;

    return {
        name,
        categoryId,
        categoryName,
        type: $('#pT').value.trim(),
        size: $('#pS').value,
        price,
        stock,
        description: $('#pD').value.trim(),
        photoFile: $('#pF').files?.[0] || null,
        color: $('#pCol').value.trim(),
    };
}

// ==========================================
// 8. Event Listeners & Initial Load
// ==========================================
$('#addP')?.addEventListener('click', () => openProductModal());
$('#addI')?.addEventListener('click', () => openFlowerModal());

$('#fP')?.addEventListener('change', () => {
    state.showAllProducts = false;
    renderProducts();
});

$('#fI')?.addEventListener('change', () => {
    state.showAllFlowers = false;
    renderFlowers();
});

$('#adminSearch')?.addEventListener('input', () => {
    renderProducts();
    renderFlowers();
});

$('#adminSearchForm')?.addEventListener('submit', (e) => e.preventDefault());

$('#vallP')?.addEventListener('click', () => {
    state.showAllProducts = !state.showAllProducts;
    renderProducts();
});

$('#vallI')?.addEventListener('click', openAllFlowersModal);

// Products table delegation
$('#pBody')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.ib, .link-btn');
    if (!btn) return;

    const product = state.products.find((x) => String(x.id) === btn.dataset.id);
    if (!product) return;

    if (btn.dataset.act === 'edit') {
        openProductModal(product);
    } else if (btn.dataset.act === 'del') {
        openModal(
            `Delete product ${formatProductId(product.id)}`,
            `<p>Are you sure you want to delete <strong>${escapeHtml(product.name)}</strong>?</p>
             <p class="err" id="delProdE" role="alert"></p>`,
            [
                { label: 'Cancel' },
                {
                    label: 'Delete',
                    dark: true,
                    keep: true,
                    fn: async (delBtn) => {
                        delBtn.disabled = true;
                        try {
                            const res = await fetch(`/api/products/${product.id}`, {
                                method: 'DELETE',
                                credentials: 'include'
                            });
                            const result = await res.json();

                            if (!res.ok) {
                                $('#delProdE').textContent = result.message || 'Could not delete product.';
                                delBtn.disabled = false;
                                return;
                            }

                            closeModal();
                            state.products = state.products.filter((x) => x.id !== product.id);
                            renderProducts();
                        } catch (err) {
                            console.error('Delete product error:', err);
                            $('#delProdE').textContent = 'Network error. Please try again.';
                            delBtn.disabled = false;
                        }
                    }
                }
            ]
        );
    } else if (btn.dataset.act === 'preview' && product.photo) {
        openModal(
            `${formatProductId(product.id)} — ${product.name}`,
            `<div style="text-align:center;">
                <img src="${escapeHtml(product.photo)}" alt="${escapeHtml(product.name)}" style="max-width:100%; max-height:60vh; border-radius:8px; object-fit:contain;">
            </div>`,
            [{ label: 'Close', dark: true }]
        );
    }
});

// Categories add
$('#addCat')?.addEventListener('click', () => {
    const bodyHtml = `
        <div class="m-field">
            <label for="newCatName">Category name</label>
            <input id="newCatName" maxlength="40" placeholder="e.g. Bouquets, Dried Flowers">
            <p class="err" id="newCatNameE" role="alert"></p>
        </div>
        <div class="m-field">
            <label for="newCatDesc">Description (optional)</label>
            <textarea id="newCatDesc" rows="3" maxlength="300" placeholder="Short description for this category"></textarea>
        </div>
        <div class="m-field" style="display:flex; align-items:center; gap:8px;">
            <input id="newCatActive" type="checkbox" checked style="width:auto;">
            <label for="newCatActive" style="margin:0; cursor:pointer;">Active</label>
        </div>
    `;

    openModal('New category', bodyHtml, [
        { label: 'Cancel' },
        {
            label: 'Add category',
            dark: true,
            keep: true,
            fn: async (btn) => {
                const name = $('#newCatName').value.trim();
                const description = $('#newCatDesc').value.trim();
                const is_active = $('#newCatActive').checked ? 1 : 0;

                if (!setFieldError('newCatName', name.length >= 2 ? '' : 'Enter a name (2+ characters).')) {
                    return;
                }

                btn.disabled = true;
                try {
                    const res = await fetch('/api/products/categories', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ name, description, is_active })
                    });
                    const result = await res.json();
                    if (!res.ok) {
                        setFieldError('newCatName', result.message || 'Failed to add category.');
                        btn.disabled = false;
                        return;
                    }

                    closeModal();
                    await loadCategories();
                } catch (err) {
                    console.error('Add category error:', err);
                    setFieldError('newCatName', 'Network error. Please try again.');
                    btn.disabled = false;
                }
            }
        }
    ]);
});

// Categories table delegation
$('#cBody')?.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-cat]');
    if (editBtn) {
        const id = editBtn.dataset.editCat;
        const cat = state.categories.find((c) => String(c.category_id) === String(id));
        if (!cat) return;

        const isActiveChecked = Number(cat.is_active) === 1 ? 'checked' : '';

        openModal(
            `Edit category #CAT-${String(cat.category_id).padStart(3, '0')}`,
            `<div class="m-field">
                <label for="editCatName">Category name</label>
                <input id="editCatName" maxlength="40" value="${escapeHtml(cat.name)}">
                <p class="err" id="editCatNameE" role="alert"></p>
            </div>
            <div class="m-field">
                <label for="editCatDesc">Description (optional)</label>
                <textarea id="editCatDesc" rows="3" maxlength="300">${escapeHtml(cat.description || '')}</textarea>
            </div>
            <div class="m-field" style="display:flex; align-items:center; gap:8px;">
                <input id="editCatActive" type="checkbox" ${isActiveChecked} style="width:auto;">
                <label for="editCatActive" style="margin:0; cursor:pointer;">Active</label>
            </div>`,
            [
                { label: 'Cancel' },
                {
                    label: 'Save changes',
                    dark: true,
                    keep: true,
                    fn: async (btn) => {
                        const name = $('#editCatName').value.trim();
                        const description = $('#editCatDesc').value.trim();
                        const is_active = $('#editCatActive').checked ? 1 : 0;

                        if (!setFieldError('editCatName', name.length >= 2 ? '' : 'Enter a name (2+ characters).')) {
                            return;
                        }

                        btn.disabled = true;
                        try {
                            const res = await fetch(`/api/products/categories/${id}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                credentials: 'include',
                                body: JSON.stringify({ name, description, is_active })
                            });
                            const result = await res.json();
                            if (!res.ok) {
                                setFieldError('editCatName', result.message || 'Failed to update category.');
                                btn.disabled = false;
                                return;
                            }

                            closeModal();
                            await loadCategories();
                            await loadProducts();
                            await loadFlowers();
                        } catch (err) {
                            console.error('Update category error:', err);
                            setFieldError('editCatName', 'Network error. Please try again.');
                            btn.disabled = false;
                        }
                    }
                }
            ]
        );
        return;
    }

    const delBtn = e.target.closest('[data-del-cat]');
    if (!delBtn) return;

    const id = delBtn.dataset.delCat;
    const cat = state.categories.find((c) => String(c.category_id) === String(id));
    const catLabel = cat ? `<strong>${escapeHtml(cat.name)}</strong>` : 'this category';

    openModal(
        'Remove category',
        `<p>Are you sure you want to remove ${catLabel}?</p>
         <p class="err" id="delCatE" role="alert"></p>`,
        [
            { label: 'Cancel' },
            {
                label: 'Remove',
                dark: true,
                keep: true,
                fn: async (btn) => {
                    btn.disabled = true;
                    try {
                        const res = await fetch(`/api/products/categories/${id}`, {
                            method: 'DELETE',
                            credentials: 'include'
                        });
                        const result = await res.json();

                        if (!res.ok) {
                            $('#delCatE').textContent = result.message || 'Could not remove category.';
                            btn.disabled = false;
                            return;
                        }

                        closeModal();
                        await loadCategories();
                    } catch (err) {
                        console.error('Delete category error:', err);
                        $('#delCatE').textContent = 'Network error. Please try again.';
                        btn.disabled = false;
                    }
                }
            }
        ]
    );
});

// Restock (Flowers) table delegation
$('#iBody')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.ib, .link-btn');
    if (!btn) return;

    const flower = state.flowers.find((f) => String(f.id) === btn.dataset.id);
    if (!flower) return;

    const act = btn.dataset.flowerAct;
    if (act === 'edit') {
        openFlowerModal(flower);
    } else if (act === 'preview' && flower.photo) {
        openModal(
            `${formatItemId(flower.item_no)} — ${flower.flower_name}`,
            `<div style="text-align:center;">
                <img src="${escapeHtml(flower.photo)}" alt="${escapeHtml(flower.flower_name)}" style="max-width:100%; max-height:60vh; border-radius:8px; object-fit:contain;">
            </div>`,
            [{ label: 'Close', dark: true }]
        );
    } else if (act === 'del') {
        openModal(
            `Delete item ${formatItemId(flower.item_no)}`,
            `<p>Are you sure you want to delete <strong>${escapeHtml(flower.flower_name)}</strong>?</p>
             <p class="err" id="delFlowerE" role="alert"></p>`,
            [
                { label: 'Cancel' },
                {
                    label: 'Delete',
                    dark: true,
                    keep: true,
                    fn: async (delBtn) => {
                        delBtn.disabled = true;
                        try {
                            const res = await fetch(`/api/products/flowers/${flower.id}`, {
                                method: 'DELETE',
                                credentials: 'include'
                            });
                            const result = await res.json();
                            if (!res.ok) {
                                $('#delFlowerE').textContent = result.message || 'Could not delete item.';
                                delBtn.disabled = false;
                                return;
                            }

                            closeModal();
                            await loadFlowers();
                        } catch (err) {
                            console.error('Delete flower error:', err);
                            $('#delFlowerE').textContent = 'Network error. Please try again.';
                            delBtn.disabled = false;
                        }
                    }
                }
            ]
        );
    }
});

// Submit modal on Enter inside text inputs
$('#mBody')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file') {
        e.preventDefault();
        $('#mActions .btn.dark')?.click();
    }
});

// Run on page load
renderProducts();
loadCategories();
loadProducts();
loadFlowers();