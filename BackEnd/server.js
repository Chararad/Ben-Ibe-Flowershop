require('dotenv').config({path : './Secret.env' });
const cookieParser = require('cookie-parser')
const path =  require('path')
const authRoutes = require('./routes/authRoutes');
const express = require('express');

const app = express();
const myPort = process.env.PortNumber || 3000;


app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);

app.get('/js/admin-:name.js', 
    requireAuth, 
    requireRole(ROLES.ADMIN, ROLES.INVENTORY_ADMIN),
    (req, res) =>{
        const filePath = path.join(__dirname, 'private', 'js', `admin-${req.params.name}.js`);
        res.sendFile(filePath, err =>{
            if(err) res.status(404).end();
        });
    }
)
app.use(express.static(path.join(__dirname, 'public')));

app.listen(myPort, () =>{
    console.log(`The server is running at http://localhost:${myPort}`);
});