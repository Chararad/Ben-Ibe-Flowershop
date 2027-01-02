const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { supabaseAdmin } = require('../config/supabase');
const requireAuth = require('../middleware/requireAuth');
const { requireRole } = require('../middleware/requireRole');

const ALLOWED_AVAILABILITY = ['Available', 'Unavailable', 'Out Of Stock'];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed.'));
        }
    }
});

// ==========================================
// CATEGORIES ROUTES
// ==========================================
// GET /api/products/categories — Fetch all categories with description & status
router.get('/categories', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const { data, error } = await supabaseAdmin
            .from('categories')
            .select('category_id, name:category_name, description, is_active')
            .order('category_id', { ascending: true });

        if (error) {
            console.error('Supabase categories error:', error);
            return res.status(500).json({ message: 'Failed to load categories.' });
        }

        res.json({ categories: data });
    } catch (err) {
        console.error('Categories error:', err);
        res.status(500).json({ message: 'Failed to load categories.' });
    }
});

// POST /api/products/categories — Create a new category
router.post('/categories', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const name = (req.body.name || '').trim();
        const description = (req.body.description || '').trim() || null;
        const is_active = Number(req.body.is_active) === 0 ? 0 : 1;

        if (!name || name.length < 2) {
            return res.status(400).json({ message: 'Category name must be at least 2 characters.' });
        }

        const { data, error } = await supabaseAdmin
            .from('categories')
            .insert([{ category_name: name, description, is_active }])
            .select('category_id, name:category_name, description, is_active')
            .single();

        if (error) {
            console.error('Supabase insert category error:', error);
            return res.status(500).json({ message: error.message || 'Failed to add category.' });
        }

        res.status(201).json({ category: data });
    } catch (err) {
        console.error('Add category error:', err);
        res.status(500).json({ message: 'Failed to add category.' });
    }
});

// PUT /api/products/categories/:id — Update category name, description, and active status
router.put('/categories/:id', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const categoryId = Number(req.params.id);
        const name = (req.body.name || '').trim();
        const description = (req.body.description || '').trim() || null;
        const is_active = Number(req.body.is_active) === 0 ? 0 : 1;

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({ message: 'Invalid category ID.' });
        }
        if (!name || name.length < 2) {
            return res.status(400).json({ message: 'Category name must be at least 2 characters.' });
        }

        const { data, error } = await supabaseAdmin
            .from('categories')
            .update({ category_name: name, description, is_active })
            .eq('category_id', categoryId)
            .select('category_id, name:category_name, description, is_active')
            .single();

        if (error) {
            console.error('Supabase update category error:', error);
            return res.status(500).json({ message: error.message || 'Failed to update category.' });
        }

        res.json({ category: data });
    } catch (err) {
        console.error('Update category error:', err);
        res.status(500).json({ message: 'Failed to update category.' });
    }
});

// DELETE /api/products/categories/:id — Remove a category (only if unused)
router.delete('/categories/:id', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const categoryId = Number(req.params.id);
        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({ message: 'Invalid category ID.' });
        }

        const { error } = await supabaseAdmin
            .from('categories')
            .delete()
            .eq('category_id', categoryId);

        if (error) {
            console.error('Supabase delete category error:', error);
            return res.status(400).json({
                message: 'Cannot delete this category (it may still be used by existing products).'
            });
        }

        res.json({ deleted: true });
    } catch (err) {
        console.error('Delete category error:', err);
        res.status(500).json({ message: 'Failed to delete category.' });
    }
});

// ==========================================
// RESTOCK / FLOWERS ROUTES
// ==========================================

// GET /api/products/flowers — Fetch all flowers with category name & item_no
router.get('/flowers', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const { data, error } = await supabaseAdmin
            .from('flowers')
            .select(`
                flower_id,
                item_no,
                flower_name,
                color_name,
                is_sprayed,
                is_two_tone,
                is_assorted,
                is_active,
                category_id,
                stock,
                thumbnail_path,
                categories ( name:category_name )
            `)
            .order('item_no', { ascending: true });

        if (error) {
            console.error('Supabase fetch flowers error:', error);
            return res.status(500).json({ message: 'Failed to load flowers.' });
        }

        const flowers = data.map((f) => ({
            id: f.flower_id,
            item_no: f.item_no,
            flower_name: f.flower_name,
            color_name: f.color_name,
            is_sprayed: Boolean(f.is_sprayed),
            is_two_tone: Boolean(f.is_two_tone),
            is_assorted: Boolean(f.is_assorted),
            is_active: Boolean(f.is_active),
            category_id: f.category_id,
            category: f.categories?.name || 'Uncategorized',
            stock: f.stock ?? 0,
            photo: f.thumbnail_path
        }));

        res.json({ flowers });
    } catch (err) {
        console.error('Fetch flowers error:', err);
        res.status(500).json({ message: 'Failed to load flowers.' });
    }
});

// POST /api/products/flowers — Add a new flower item
router.post('/flowers', requireAuth, requireRole(2, 3), upload.single('photo'), async (req, res) => {
    try {
        const flower_name = (req.body.flower_name || '').trim();
        const color_name = (req.body.color_name || '').trim();
        const category_id = req.body.category_id ? Number(req.body.category_id) : null;
        const stock = Number(req.body.stock ?? 0);
        const is_sprayed = req.body.is_sprayed === 'true' || req.body.is_sprayed === true;
        const is_two_tone = req.body.is_two_tone === 'true' || req.body.is_two_tone === true;
        const is_assorted = req.body.is_assorted === 'true' || req.body.is_assorted === true;
        const is_active = req.body.is_active !== 'false' && req.body.is_active !== false;

        if (!flower_name) {
            return res.status(400).json({ message: 'Flower name is required.' });
        }
        if (Number.isNaN(stock) || stock < 0) {
            return res.status(400).json({ message: 'Stock must be 0 or greater.' });
        }

        let thumbnail_path = null;
        if (req.file) {
            const ext = path.extname(req.file.originalname) || '.jpg';
            const fileName = `flower-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;

            const { error: uploadError } = await supabaseAdmin.storage
                .from('products')
                .upload(fileName, req.file.buffer, {
                    contentType: req.file.mimetype,
                    upsert: false
                });

            if (uploadError) {
                console.error('Supabase flower image upload error:', uploadError);
                return res.status(500).json({ message: 'Failed to upload flower photo.' });
            }

            const { data: publicUrlData } = supabaseAdmin.storage
                .from('products')
                .getPublicUrl(fileName);

            thumbnail_path = publicUrlData.publicUrl;
        }

        const { data, error } = await supabaseAdmin
            .from('flowers')
            .insert([{
                flower_name,
                color_name: color_name || null,
                is_sprayed,
                is_two_tone,
                is_assorted,
                is_active,
                category_id,
                stock,
                thumbnail_path
            }])
            .select()
            .single();

        if (error) {
            console.error('Supabase insert flower error:', error);
            return res.status(500).json({ message: error.message || 'Failed to add flower.' });
        }

        res.status(201).json({ flower: data });
    } catch (err) {
        console.error('Add flower error:', err);
        res.status(500).json({ message: 'Failed to add flower.' });
    }
});

// PUT /api/products/flowers/:id — Update a flower item
router.put('/flowers/:id', requireAuth, requireRole(2, 3), upload.single('photo'), async (req, res) => {
    try {
        const flowerId = req.params.id;
        const flower_name = (req.body.flower_name || '').trim();
        const color_name = (req.body.color_name || '').trim();
        const category_id = req.body.category_id ? Number(req.body.category_id) : null;
        const stock = Number(req.body.stock ?? 0);
        const is_sprayed = req.body.is_sprayed === 'true' || req.body.is_sprayed === true;
        const is_two_tone = req.body.is_two_tone === 'true' || req.body.is_two_tone === true;
        const is_assorted = req.body.is_assorted === 'true' || req.body.is_assorted === true;
        const is_active = req.body.is_active !== 'false' && req.body.is_active !== false;

        if (!flower_name) {
            return res.status(400).json({ message: 'Flower name is required.' });
        }
        if (Number.isNaN(stock) || stock < 0) {
            return res.status(400).json({ message: 'Stock must be 0 or greater.' });
        }

        const updates = {
            flower_name,
            color_name: color_name || null,
            is_sprayed,
            is_two_tone,
            is_assorted,
            is_active,
            category_id,
            stock
        };

        if (req.file) {
            const ext = path.extname(req.file.originalname) || '.jpg';
            const fileName = `flower-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;

            const { error: uploadError } = await supabaseAdmin.storage
                .from('products')
                .upload(fileName, req.file.buffer, {
                    contentType: req.file.mimetype,
                    upsert: false
                });

            if (uploadError) {
                console.error('Supabase flower image upload error:', uploadError);
                return res.status(500).json({ message: 'Failed to upload flower photo.' });
            }

            const { data: publicUrlData } = supabaseAdmin.storage
                .from('products')
                .getPublicUrl(fileName);

            updates.thumbnail_path = publicUrlData.publicUrl;
        }

        const { data, error } = await supabaseAdmin
            .from('flowers')
            .update(updates)
            .eq('flower_id', flowerId)
            .select()
            .single();

        if (error) {
            console.error('Supabase update flower error:', error);
            return res.status(500).json({ message: error.message || 'Failed to update flower.' });
        }

        res.json({ flower: data });
    } catch (err) {
        console.error('Update flower error:', err);
        res.status(500).json({ message: 'Failed to update flower.' });
    }
});

// DELETE /api/products/flowers/:id — Delete a flower item
router.delete('/flowers/:id', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const flowerId = req.params.id;
        const { error } = await supabaseAdmin
            .from('flowers')
            .delete()
            .eq('flower_id', flowerId);

        if (error) {
            console.error('Supabase delete flower error:', error);
            return res.status(400).json({ message: error.message || 'Could not delete flower item.' });
        }

        res.json({ deleted: true });
    } catch (err) {
        console.error('Delete flower error:', err);
        res.status(500).json({ message: 'Failed to delete flower item.' });
    }
});

// ==========================================
// PRODUCTS ROUTES
// ==========================================

// GET /api/products/public — Public catalog for customers (no auth required)
router.get('/public', async (req, res) => {
    try {
        const { category } = req.query;

        let query = supabaseAdmin
            .from('products')
            .select(`
                product_id,
                category_id,
                name,
                description,
                price,
                stock_quantity,
                thumbnail_path,
                color,
                availability,
                "rating average",
                review_count,
                categories ( name:category_name )
            `)
            .eq('is_archived', 0)
            .eq('availability', 'Available')
            .order('product_id', { ascending: false });

        const { data, error } = await query;

        if (error) {
            console.error('Supabase public products error:', error);
            return res.status(500).json({ message: 'Failed to load products.' });
        }

        const products = data
            .filter((p) => !category || p.categories?.name === category)
            .map((p) => ({
                id: p.product_id,
                category_id: p.category_id,
                name: p.name,
                description: p.description,
                price: Number(p.price || 0),
                stock: p.stock_quantity ?? 0,
                photo: p.thumbnail_path,
                color: p.color,
                rating: Number(p['rating average'] || 0),
                count: Number(p.review_count || 0),
                category: p.categories?.name || 'Uncategorized'
            }));

        res.json({ products });
    } catch (err) {
        console.error('Public products error:', err);
        res.status(500).json({ message: 'Failed to load products.' });
    }
});

// GET /api/products/public
// Public storefront endpoint: no auth required, only non-archived & available products
router.get('/public', async (req, res) => {
  try {
    const { category, q } = req.query;

    let query = supabase
      .from('products')
      .select('id, name, description, price, category, color, photo, rating, stock, is_archived, is_available')
      .eq('is_archived', false)
      .eq('is_available', true)
      .order('created_at', { ascending: false });

    if (category && category.trim() && category.toLowerCase() !== 'all') {
      query = query.ilike('category', category.trim());
    }

    if (q && q.trim()) {
      const term = q.trim();
      query = query.or(`name.ilike.%${term}%,category.ilike.%${term}%,color.ilike.%${term}%,description.ilike.%${term}%`);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Supabase error in GET /api/products/public:', error);
      return res.status(500).json({ error: 'Failed to fetch products' });
    }

    return res.json({ products: data || [] });
  } catch (err) {
    console.error('Server error in GET /api/products/public:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/products — Fetch all non-archived products with their category name
router.get('/', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const { data, error } = await supabaseAdmin
            .from('products')
            .select(`
                product_id,
                category_id,
                name,
                description,
                price,
                stock_quantity,
                thumbnail_path,
                color,
                availability,
                categories ( name:category_name )
            `)
            .eq('is_archived', 0)
            .order('product_id', { ascending: false });

        if (error) {
            console.error('Supabase fetch products error:', error);
            return res.status(500).json({ message: 'Failed to load products.' });
        }

        const products = data.map((p) => ({
            id: p.product_id,
            category_id: p.category_id,
            name: p.name,
            description: p.description,
            price: p.price,
            stock: p.stock_quantity,
            photo: p.thumbnail_path,
            color: p.color || null,
            availability: p.availability,
            category: p.categories?.name || 'Uncategorized'
        }));

        res.json({ products });
    } catch (err) {
        console.error('Fetch products error:', err);
        res.status(500).json({ message: 'Failed to load products.' });
    }
});

// POST /api/products — Create a new product (Roles 2 & 3 only)
router.post('/', requireAuth, requireRole(2, 3), upload.single('photo'), async (req, res) => {
    try {
        const {
            category_id,
            name,
            description = null,
            price = null,
            stock_quantity = 0,
            is_featured = 0,
            is_best_seller = 0,
            availability = 'Unavailable',
            color = null
        } = req.body;

        let thumbnail_path = req.body.thumbnail_path || null;

        if (!category_id || !name || !name.trim()) {
            return res.status(400).json({ message: 'category_id and name are required.' });
        }

        const parsedPrice = price !== null && price !== '' ? Number(price) : null;
        if (parsedPrice !== null && (Number.isNaN(parsedPrice) || parsedPrice <= 0)) {
            return res.status(400).json({ message: 'Price must be greater than 0.' });
        }

        const parsedStock = Number(stock_quantity);
        if (Number.isNaN(parsedStock) || parsedStock < 0) {
            return res.status(400).json({ message: 'Stock quantity must be 0 or greater.' });
        }

        if (!ALLOWED_AVAILABILITY.includes(availability)) {
            return res.status(400).json({ message: 'Invalid availability status.' });
        }

        if (req.file) {
            const ext = path.extname(req.file.originalname) || '.jpg';
            const fileName = `product-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;

            const { error: uploadError } = await supabaseAdmin.storage
                .from('products')
                .upload(fileName, req.file.buffer, {
                    contentType: req.file.mimetype,
                    upsert: false
                });

            if (uploadError) {
                console.error('Supabase storage upload error:', uploadError);
                return res.status(500).json({ message: 'Failed to upload product image.' });
            }

            const { data: publicUrlData } = supabaseAdmin.storage
                .from('products')
                .getPublicUrl(fileName);

            thumbnail_path = publicUrlData.publicUrl;
        }

        const created_by = req.user.user_id;

        const { data, error } = await supabaseAdmin
            .from('products')
            .insert([
                {
                    category_id: Number(category_id),
                    created_by,
                    name: name.trim(),
                    description,
                    price: parsedPrice,
                    stock_quantity: parsedStock,
                    is_featured: Number(is_featured) ? 1 : 0,
                    is_best_seller: Number(is_best_seller) ? 1 : 0,
                    is_archived: 0,
                    thumbnail_path,
                    color: color ? color.trim() : null,
                    'rating average': 0,
                    review_count: 0,
                    availability
                }
            ])
            .select()
            .single();

        if (error) {
            console.error('Supabase insert error:', error);
            return res.status(500).json({ message: error.message || 'Failed to create product.' });
        }

        res.status(201).json({ product: data });
    } catch (err) {
        console.error('Add product error:', err);
        res.status(500).json({ message: 'Failed to create product.' });
    }
});

// PUT /api/products/:id — Update an existing product (optional new photo)
router.put('/:id', requireAuth, requireRole(2, 3), upload.single('photo'), async (req, res) => {
    try {
        const productId = Number(req.params.id);
        if (!Number.isInteger(productId) || productId <= 0) {
            return res.status(400).json({ message: 'Invalid product ID.' });
        }

        const {
            category_id,
            name,
            description = null,
            price = null,
            stock_quantity = 0,
            availability = 'Unavailable',
            color = null
        } = req.body;

        if (!category_id || !name || !name.trim()) {
            return res.status(400).json({ message: 'category_id and name are required.' });
        }

        const parsedPrice = price !== null && price !== '' ? Number(price) : null;
        if (parsedPrice !== null && (Number.isNaN(parsedPrice) || parsedPrice <= 0)) {
            return res.status(400).json({ message: 'Price must be greater than 0.' });
        }

        const parsedStock = Number(stock_quantity);
        if (Number.isNaN(parsedStock) || parsedStock < 0) {
            return res.status(400).json({ message: 'Stock quantity must be 0 or greater.' });
        }

        if (!ALLOWED_AVAILABILITY.includes(availability)) {
            return res.status(400).json({ message: 'Invalid availability status.' });
        }

        const updates = {
            category_id: Number(category_id),
            name: name.trim(),
            description: description || null,
            price: parsedPrice,
            stock_quantity: parsedStock,
            color: color ? color.trim() : null,
            availability
        };

        if (req.file) {
            const ext = path.extname(req.file.originalname) || '.jpg';
            const fileName = `product-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;

            const { error: uploadError } = await supabaseAdmin.storage
                .from('products')
                .upload(fileName, req.file.buffer, {
                    contentType: req.file.mimetype,
                    upsert: false
                });

            if (uploadError) {
                console.error('Supabase storage upload error:', uploadError);
                return res.status(500).json({ message: 'Failed to upload product image.' });
            }

            const { data: publicUrlData } = supabaseAdmin.storage
                .from('products')
                .getPublicUrl(fileName);

            updates.thumbnail_path = publicUrlData.publicUrl;
        }

        const { data, error } = await supabaseAdmin
            .from('products')
            .update(updates)
            .eq('product_id', productId)
            .select()
            .single();

        if (error) {
            console.error('Supabase update error:', error);
            return res.status(500).json({ message: error.message || 'Failed to update product.' });
        }

        res.json({ product: data });
    } catch (err) {
        console.error('Update product error:', err);
        res.status(500).json({ message: 'Failed to update product.' });
    }
});

// DELETE /api/products/:id — Delete a product
router.delete('/:id', requireAuth, requireRole(2, 3), async (req, res) => {
    try {
        const productId = Number(req.params.id);
        if (!Number.isInteger(productId) || productId <= 0) {
            return res.status(400).json({ message: 'Invalid product ID.' });
        }

        const { error } = await supabaseAdmin
            .from('products')
            .delete()
            .eq('product_id', productId);

        if (error) {
            console.error('Supabase delete product error:', error);
            return res.status(400).json({
                message: 'Cannot delete this product (it may be linked to an existing order).'
            });
        }

        res.json({ deleted: true });
    } catch (err) {
        console.error('Delete product error:', err);
        res.status(500).json({ message: 'Failed to delete product.' });
    }
});

module.exports = router;