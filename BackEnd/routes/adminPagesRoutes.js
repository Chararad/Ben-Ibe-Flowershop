const path = require('path');
const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const { requireRole, ROLES } = require('../middleware/requireRole');

const router = express.Router();
const adminDir = path.join(__dirname, '..', 'private', 'admin');
const adminJsDir = path.join(__dirname, '..', 'private', 'scripts');

const sharedAdminPages = ['dashboard', 'orders', 'products', 'profile'];
sharedAdminPages.forEach(page =>{
    router.get(`/admin/admin-${page}.html`,
        requireAuth,
        requireRole(ROLES.ADMIN, ROLES.INVENTORY_ADMIN), (req, res) =>{
            res.sendFile(path.join(adminDir, `admin-${page}.html`))
        }
    );
});

const adminOnlyPages = ['bookings', 'customers', 'staff'];
adminOnlyPages.forEach(page =>{
    router.get(`/admin/admin-${page}.html`,
        requireAuth,
        requireRole(ROLES.ADMIN), (req, res) =>{
            res.sendFile(path.join(adminDir, `admin-${page}.html`))
        }
    );
})

router.get(
    '/scripts/admin-:name.js',
    requireAuth,
    requireRole(ROLES.ADMIN, ROLES.INVENTORY_ADMIN),
    (req, res) => {
        const filePath = path.join(adminJsDir, `admin-${req.params.name}.js`);
        res.sendFile(filePath, err => {
            if (err) res.status(404).end();
        });
    }
);

module.exports = router;