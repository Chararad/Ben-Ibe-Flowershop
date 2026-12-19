const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const authIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: true,
    message: { error: 'Too many requests from this IP. Please try again in 15 minutes.'}
});

const authEmailLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    keyGenerator: (req) =>{
        const email = req.body?.email;
        if(typeof email === 'string' && email.trim()){
            return email.toLowerCase().trim();
        }
        return rateLimit.ipKeyGenerator(req.ip);
    },
    standardHeaders: true,
    legacyHeaders: true,
    message: { error: 'Too many requests from this IP. Please try again in 15 minutes.'}
});

module.exports = {
    authIpLimiter,
    authEmailLimiter
}

