
const supabase = require('../config/supabase');

async function requireAuth(req, res, next){
    const token = req.cookies?.sb_access_token;
    if(!token) return res.status(401).json({ error: 'Not Authenticated'});

    const { data: { user }, error } = await supabase.auth.getUser(token);
    if(error || !user) return res.status(401).json({ error: 'Invalid or expired session'})

    const {data: profile, error: profileErr } = await supabase
    .from('users')
    .select('*')
    .eq('auth_id', user.id)
    .single();

    if(profileErr || !profile)
        return res.status(404).json({ error: 'User profile not found'});

    req.user = profile;
    next();
}

module.exports = requireAuth;