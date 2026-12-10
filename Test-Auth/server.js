require('dotenv').config({path : './API.env' });
console.log("ID:", process.env.GoogleClientID);
const express = require('express');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const app = express();

app.use(express.static('public'));

app.use(session({
    secret : process.env.MySessionKey,
    resave: false,
    saveUninitialized: false
}))

app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

passport.use(new GoogleStrategy({
    clientID: process.env.GoogleClientID,
    clientSecret: process.env.GoogleClientSecret,
    callbackURL: 'http://localhost:3000/auth/google/callback'
},
(accessToken, refreshToken, profile, done) => {
    return done(null, profile);
}
));

app.get('/auth/google',
    passport.authenticate('google', { 
        scope: ['profile', 'email'],
        prompt: 'select_account'})
);

app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/'}),
    (req, res) => {
        res.redirect('/profile');
    }
);

app.get('/profile', (req, res) =>{
    if (!req.isAuthenticated()) return res.redirect('/');
    res.send(`Hello, ${req.user.displayName}! Email: ${req.user.emails[0].value}`)
});


app.listen(3000, () =>{
    console.log("Server is running.")
})