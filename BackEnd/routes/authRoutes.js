const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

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

    res.cookie('sb_access_token', data.session.access_token,{
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
    });

    res.json({ message: 'Email verified! You are now logged in.'})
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

    res.cookie('sb_access_token', data.session.access_token, {
        httpOnly : true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
    });

    res.json({ message: 'Login successful'});
});

router.post('/logout', (req, res) => {
    res.clearCookie('sb_access_token');
    res.json({ message: 'Logged out.'});
});

module.exports = router;