const ROLES = {
    CUSTOMER: 1,
    ADMIN: 2,
    INVENTORY_ADMIN: 3
};

function requireRole(...allowedRoles){
    return (req, res, next) =>{
        if(!req.user){
            return res.status(401).json({ error: 'Authentication required. '})
        }

        if(req.user.account?.status?.toLowerCase() === 'suspended'){
            return res.status(403).json({ error: 'Account suspended'});
        }

        const userRoleId = Number(req.user.role_id);

        if(!allowedRoles.includes(userRoleId)){
            if (req.path.endsWith('.html')) {
                return res.status(403).redirect('/html/403.html');
            }
            return res.status(403).json({
                error: 'Access denied. Insufficient permissions'
            });
        }
        next();
    };
}

module.exports = { requireRole, ROLES };