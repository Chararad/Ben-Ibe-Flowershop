
const cookieParser = require('cookie-parser')
const path =  require('path')
const authRoutes = require('./routes/authRoutes');
require('dotenv').config({path : './Secret.env' });

const express = require('express');

const app = express();
const myPort = process.env.PortNumber || 3000;


app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);
app.use(express.static(path.join(__dirname, 'public')));

app.listen(myPort, () =>{
    console.log(`The server is running at http://localhost:${myPort}`);
});