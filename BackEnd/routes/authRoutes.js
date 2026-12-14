const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const requireAuth = require('../middleware/requireAuth');
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GoogleClientID);

router.get('/google-config', (req, res) =>{
    res.json({
        clientId: process.env.GoogleClientID
    });
});

router.post('/google', async(req, res) =>{
    try{
        const idToken = req.body.credential || req.body.credentials;
        if(!idToken){
            return res.status(400).json({ error: 'Missing Google credentials'});
        }

        const { data, error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: idToken
        });

        if(error || !data.session){
            return res.status(401).json({
                error: error?.message || 'Google authentication failed'
            });
        }

        await supabase
        .from('users')
        .update({
                last_login_at: new Date().toISOString(),
                account_status: 'Active'
        })
        .eq('auth_id', data.user.id);

        await supabase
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
            user: data.user
        })

    }
    catch (err){
        console.error('Google auth error: ', err)
        return res.status(500).json({
            error: err.message || 'Internal Server Error'
        });
    }
});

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

    const authUser = data.user;
    
    if(!authUser) throw new Error('Sign-in returned no user');


    if(error)
        return res.status(401).json({ error: error.message});
    
    const { data: updatedUser, error: updateError } = await supabase.from('users')
    .upsert({
        last_login_at: new Date().toISOString(),
        account_status: 'Active'
    }, { onConflict: 'auth_id' }
    )
    .select('user_id, last_login_at')
    .maybeSingle();

    if(updateError) {
        console.error('User update failed:', updateError)
    } 
    else
        if(!updatedUser) {
            console.error('No users row found with this auth_id:', data.user.id)}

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