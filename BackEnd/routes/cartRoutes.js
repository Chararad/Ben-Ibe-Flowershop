const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../config/supabase');
const requireAuth = require('../middleware/requireAuth');

async function getOrCreateCart(customerId) {
	const { data: existing, error } = await supabaseAdmin
		.from('cart')
		.select('cart_id')
		.eq('customer_id', customerId)
		.maybeSingle();
	if (error) throw error;
	if (existing) return existing.cart_id;

	const { data: created, error: createErr } = await supabaseAdmin
		.from('cart')
		.insert({ customer_id: customerId })
		.select('cart_id')
		.single();
	if (createErr) throw createErr;
	return created.cart_id;
}

async function getProductPrice(productId) {
	const { data: product, error } = await supabaseAdmin
		.from('products')
		.select('price')
		.eq('product_id', productId)
		.single();
	if (error || !product) throw new Error('Product not found');
	return Number(product.price || 0);
}

async function fetchCartItems(cartId) {
	const { data, error } = await supabaseAdmin
		.from('cart_items')
		.select(`
			cart_items_id,
			cart_id,
			product_id,
			customization_id,
			quantity,
			unit_price,
			line_total,
			products ( product_id, name, price, thumbnail_path )
		`)
		.eq('cart_id', cartId)
		.order('created_at', { ascending: true });
	if (error) throw error;

	return (data || []).map((row) => {
		const product = Array.isArray(row.products) ? row.products[0] : row.products;
		const livePrice = Number(product?.price ?? row.unit_price ?? 0);
		const qty = Number(row.quantity || 1);

		return {
			id: String(row.product_id || row.cart_items_id),
			cart_item_id: row.cart_items_id,
			product_id: row.product_id,
			name: product?.name || 'Product',
			price: livePrice,
			photo: product?.thumbnail_path || '../assets/product.svg',
			qty,
			line_total: qty * livePrice,
			options: []
		};
	});
}

router.get('/', requireAuth, async (req, res) => {
	try {
		const cartId = await getOrCreateCart(req.user.user_id);
		const items = await fetchCartItems(cartId);
		res.json({ items });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

router.post('/items', requireAuth, async (req, res) => {
	try {
		const cartId = await getOrCreateCart(req.user.user_id);
		const productId = req.body.id || req.body.product_id;
		const qty = Math.min(99, Math.max(1, Number(req.body.qty || 1)));
		const unitPrice = await getProductPrice(productId);

		const { data: existing, error: findErr } = await supabaseAdmin
			.from('cart_items')
			.select('cart_items_id, quantity')
			.eq('cart_id', cartId)
			.eq('product_id', productId)
			.maybeSingle();
		if (findErr) throw findErr;

		if (existing) {
			const newQty = Math.min(99, Number(existing.quantity) + qty);
			const { error: updateErr } = await supabaseAdmin
				.from('cart_items')
				.update({
					quantity: newQty,
					unit_price: unitPrice,
					line_total: newQty * unitPrice,
					updated_at: new Date().toISOString()
				})
				.eq('cart_items_id', existing.cart_items_id);
			if (updateErr) throw updateErr;
		} else {
			const { error: insertErr } = await supabaseAdmin.from('cart_items').insert({
				cart_id: cartId,
				product_id: productId,
				quantity: qty,
				unit_price: unitPrice,
				line_total: qty * unitPrice
			});
			if (insertErr) throw insertErr;
		}

		res.json({ items: await fetchCartItems(cartId) });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

router.patch('/items/:id', requireAuth, async (req, res) => {
	try {
		const cartId = await getOrCreateCart(req.user.user_id);
		const safeQty = Math.min(99, Math.max(1, Number(req.body.qty || 1)));

		const { data: existing, error: findErr } = await supabaseAdmin
			.from('cart_items')
			.select('product_id')
			.eq('cart_id', cartId)
			.eq('cart_items_id', req.params.id)
			.single();
		if (findErr || !existing) throw new Error('Cart item not found');

		const unitPrice = await getProductPrice(existing.product_id);

		const { error: updateErr } = await supabaseAdmin
			.from('cart_items')
			.update({
				quantity: safeQty,
				unit_price: unitPrice,
				line_total: safeQty * unitPrice,
				updated_at: new Date().toISOString()
			})
			.eq('cart_id', cartId)
			.eq('cart_items_id', req.params.id);
		if (updateErr) throw updateErr;

		res.json({ items: await fetchCartItems(cartId) });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

router.delete('/items/:id', requireAuth, async (req, res) => {
	try {
		const cartId = await getOrCreateCart(req.user.user_id);
		const { error: delErr } = await supabaseAdmin
			.from('cart_items')
			.delete()
			.eq('cart_id', cartId)
			.eq('cart_items_id', req.params.id);
		if (delErr) throw delErr;

		res.json({ items: await fetchCartItems(cartId) });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

router.delete('/', requireAuth, async (req, res) => {
	try {
		const cartId = await getOrCreateCart(req.user.user_id);
		const { error: delErr } = await supabaseAdmin
			.from('cart_items')
			.delete()
			.eq('cart_id', cartId);
		if (delErr) throw delErr;
		res.status(204).end();
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

router.post('/merge', requireAuth, async (req, res) => {
	try {
		const cartId = await getOrCreateCart(req.user.user_id);
		const guestItems = Array.isArray(req.body.items) ? req.body.items : [];

		for (const item of guestItems) {
			const productId = item.id || item.product_id;
			if (!productId) continue;

			const qty = Math.min(99, Math.max(1, Number(item.qty || 1)));
			const unitPrice = await getProductPrice(productId);

			const { data: existing, error: findErr } = await supabaseAdmin
				.from('cart_items')
				.select('cart_items_id, quantity')
				.eq('cart_id', cartId)
				.eq('product_id', productId)
				.maybeSingle();
			if (findErr) throw findErr;

			if (existing) {
				const newQty = Math.min(99, Number(existing.quantity) + qty);
				const { error: updateErr } = await supabaseAdmin
					.from('cart_items')
					.update({
						quantity: newQty,
						unit_price: unitPrice,
						line_total: newQty * unitPrice,
						updated_at: new Date().toISOString()
					})
					.eq('cart_items_id', existing.cart_items_id);
				if (updateErr) throw updateErr;
			} else {
				const { error: insertErr } = await supabaseAdmin.from('cart_items').insert({
					cart_id: cartId,
					product_id: productId,
					quantity: qty,
					unit_price: unitPrice,
					line_total: qty * unitPrice
				});
				if (insertErr) throw insertErr;
			}
		}

		res.json({ items: await fetchCartItems(cartId) });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
});

module.exports = router;