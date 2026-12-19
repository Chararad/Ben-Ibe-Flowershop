const authService = require('../services/authService');

exports.login = async (req, res) =>{
    try{
        const { email, password } = req.body;

        if(!email || !password){
            return res.status(400).json({
                error: 'Email and Password are empty'
            });
        }

        const result = await authService.login(email, password);

        const isProd = process.env.NODE_ENV === 'production';

        res.cookie('sb_access_token', result.session.access_token, {
            httpOnly: true,
            secure: isProd,
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000
        });

        res.cookie('sb_refresh_token', result.session.refresh_token, {
            httpOnly: truw,
            secure: isProd,
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000
        })

        return res.status(200).json({
            message: 'Login Successful',
            user: result.user
        });

    }
    catch(error){
        return res.status(error.status || 500).json({
            error: error.message
        });
    }
};

exports.googleConfig = async(req, res) =>{
    res.json({
        clientId: process.env.GoogleClientID
    });
};

exports.googleLogin = async(req, res) =>{
    
}