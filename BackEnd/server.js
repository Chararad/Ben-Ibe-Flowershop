require('dotenv').config({path : './Secret.env' });
const cookieParser = require('cookie-parser')
const path =  require('path')
const authRoutes = require('./routes/authRoutes');
const express = require('express');
const adminPageRoutes = require('./routes/adminPagesRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');


const app = express();
const myPort = process.env.PortNumber || 3000;


app.use(express.json());
app.use(cookieParser());

app.use('/admin', (req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    next();
});

app.use('/api/auth', authRoutes);
app.use('/', adminPageRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', 'html', '404.html'));
});


app.listen(myPort, () =>{
    console.log(`The server is running at http://localhost:${myPort}`);
});