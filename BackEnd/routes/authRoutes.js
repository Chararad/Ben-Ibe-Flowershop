const express = require('express');
const router = express.Router();
const { authIpLimiter, authEmailLimiter } = require('../middleware/rateLimiter');
const { supabaseAuth, supabaseAdmin } = require('../config/supabase');
const requireAuth = require('../middleware/requireAuth');
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GoogleClientID);

router.get('/google-config', (req, res) =>{
    res.json({
        clientId: process.env.GoogleClientID
    });
});

router.post('/google', authIpLimiter, async(req, res) =>{
    try{

        
        const idToken = req.body.credential || req.body.credentials;
        if(!idToken){
            return res.status(400).json({ error: 'Missing Google credentials'});
        }

        const { data, error } = await supabaseAuth.auth.signInWithIdToken({
            provider: 'google',
            token: idToken
        });

        if(error || !data.session){
            return res.status(401).json({
                error: error?.message || 'Google authentication failed'
            });
        }

        const googleIdentity = data.user.identities?.find(i => i.provider === 'google');
        const googleId = googleIdentity?.id || data.user.user_metadata?.sub || null;

        const { data: dbUser } = await supabaseAdmin
        .from('users')
        .update({
                google_id: googleId,
                last_login_at: new Date().toISOString(),
                account_status: 'Active'
        })
        .eq('auth_id', data.user.id)
        .select('role_id')
        .maybeSingle();

        await supabaseAdmin
        .from('users')
        .update({
            email_verified_at: new Date().toISOString()
        })
        .eq('auth_id', data.user.id)
        .is('email_verified_at', null);

        const isProd = process.env.NODE_ENV === 'production';
        res.cookie('sb_access_token', data.session.access_token, {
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

        return res.status(200).json({
            message: 'Signed in with Google',
            user: {
                ...data.user,
                role_id: dbUser?.role_id ?? 1
            } 
           
        })

    }
    catch (err){
        console.error('Google auth error: ', err)
        return res.status(500).json({
            error: err.message || 'Internal Server Error'
        });
    }
});

router.post('/register', authIpLimiter, async (req, res) =>{
    try{
        const { firstName, lastName, email, password} = req.body;

        if (!firstName || !lastName || !email || !password){
            return res.status(400).json({ error : 'All fields are required.'});
        }

        const {data, error} = await supabaseAuth.auth.signUp({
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

router.post('/verify-otp', authIpLimiter, authEmailLimiter, async (req, res) =>{
    const { email, token } = req.body;

    if(!email || !token)
        return res.status(400).json({ error: 'Email and OTP are required.'});

    const {data, error} = await supabaseAuth.auth.verifyOtp({
        email,
        token,
        type: 'signup'
    });

    if(error)
        return res.status(400).json({ error: error.message });

    await supabaseAdmin
        .from('users')
        .update({
            email_verified_at: new Date().toISOString(),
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

router.post('/resend-otp', authIpLimiter, authEmailLimiter, async (req, res) =>{
    const { email } = req.body;
    if(!email) 
        return res.status(400).json({ error: 'Email is required.'});

    const { error } = await supabaseAuth.auth.resend({
        type: 'signup',
        email
    });

    if(error) return res.status(400).json({ error: error.message });

    res.status(200).json({ message: 'Verfication code resent.'})
})

router.post('/login', authIpLimiter, authEmailLimiter, async(req, res) =>{
    const { email, password } = req.body;

    if(!email || !password)
        return res.status(400).json({ error: 'Email and Password are empty.'});

    const normalizedEmail = email.toLowerCase().trim();

    const { data: existingUser } = await supabaseAdmin
            .from('users')
            .select('locked_until, account_status')
            .eq('email', normalizedEmail)
            .maybeSingle();

        if (existingUser?.locked_until && new Date(existingUser.locked_until) > new Date()) {
            return res.status(429).json({
                error: 'Account temporarily locked due to too many failed attempts. Try again in 15 minutes.'
            });
        }

        if (existingUser?.account_status?.toLowerCase() === 'suspended') {
            return res.status(403).json({
                error: 'Your account has been suspended. Please contact support.'
            });
        }

    const { data, error } = await supabaseAuth.auth.signInWithPassword({
        email, password
    });

    if(error || !data?.user) {
            const { data: lockResult } = await supabaseAdmin.rpc('record_failed_login', {
                target_email: normalizedEmail
            });

            if (lockResult?.[0]?.is_locked) {
                return res.status(429).json({
                    error: 'Too many failed login attempts. Account locked for 15 minutes.'
                });
            }

            return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if(error)
        return res.status(401).json({ error: error.message});
    
    const { data: updatedUser, error: updateError } = await supabaseAdmin
    .from('users')
    .update({
        last_login_at: new Date().toISOString(),
        account_status: 'Active'
    }
    )
    .eq('auth_id', data.user.id)
    .select('user_id, last_login_at, role_id')
    .maybeSingle();

    if (updateError) {
            console.error('User update failed:', updateError);
    }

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

    res.status(200).json({ 
        message: 'Login successful', 
        user:{
            ...data.user, 
            role_id: updatedUser?.role_id ?? 1
        } 
        
    });
});

router.get('/me', requireAuth, (req, res) =>{
   res.json({
        user: {
            id: req.user.id,
            first_name: req.user.first_name,
            last_name: req.user.last_name,
            email: req.user.email,
            role_id: req.user.role_id,
            avatar_url: req.user.avatar_url
        }
    });
});

router.post('/logout', (req, res) => {
    res.clearCookie('sb_access_token');
    res.clearCookie('sb_refresh_token');
    res.json({ message: 'Logged out.'});
});

module.exports = router;