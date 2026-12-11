const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const requireAuth = require('../middleware/requireAuth');

router.post('/register', async (req, res) =>{
    try{
        const { firstName, lastName, email, password} = req.body;

        if (!firstName || !lastName || !email || !password){
            return res.status(400).json({ error : 'All fields are required.'});
        }

        const {data, error} = await supabase.auth.signUp({
            email,
            password,
            options : {
                data : { firstName, lastName }
            }
        });

        if (error){
            return res.status(400).json({error : error.message});
        }

        res.status(201).json({
            message: 'OTP sent to your email',
            user: data.user
        })
    }
    catch(err){
        console.log('Register route crash: ', err);
        res.status(500).json({ error: err.message || 'Internal Server Error'});
    }
});

router.post('/verify-otp', async (req, res) =>{
    const { email, token } = req.body;

    if(!email || !token)
        return res.status(400).json({ error: 'Email and OTP are required.'});

    const {data, error} = await supabase.auth.verifyOtp({
        email,
        token,
        type: 'signup'
    });

    if(error)
        return res.status(400).json({ error: error.message });

    await supabase
        .from('users')
        .update({
            email_verified_at: new Date.toISOString(),
            last_login_at: new Date().toISOString(),
            account_status: 'Active'
        })
        .eq('auth_id', data.user.id);
    
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('sb_access_token', data.session.access_token,{
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
    });

    res.cookie('sb_refresh_token', data.session.refresh_token, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.status(200).json({ message: 'Email verified! You are now logged in.', user: data.user})
})

router.post('/resend-otp', async (req, res) =>{
    const { email } = req.body;
    if(!email) 
        return res.status(400).json({ error: 'Email is required.'});

    const { error } = await supabase.auth.resend({
        type: 'signup',
        email
    });

    if(error) return res.status(400).json({ error: error.message });

    res.status(200).json({ message: 'Verfication code resent.'})
})

router.post('/login', async(req, res) =>{
    const { email, password } = req.body;

    if(!email || !password)
        return res.status(400).json({ error: 'Email and Password are emepty.'});

    const { data, error } = await supabase.auth.signInWithPassword({
        email, password
    });

    if(error)
        return res.status(401).json({ error: error.message});

    await supabase.from('users')
    .update({
        last_login_at: new Date().toISOString(),
        account_status: 'Active'
    })

    res.cookie('sb_access_token', data.session.access_token, {
        httpOnly : true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
    });

    res.cookie('sb_refresh_token', data.session.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.status(200).json({ message: 'Login successful', user: data.user});
});

router.get('/me', requireAuth, (req, res) =>{
    res.json({ user: req.user });
});

router.post('/logout', (req, res) => {
    res.clearCookie('sb_access_token');
    res.clearCookie('sb_refresh_token');
    res.json({ message: 'Logged out.'});
});

module.exports = router;