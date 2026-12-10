import dotenv from 'dotenv'
dotenv.config({path : './API.env'});

import { Resend } from 'resend';

const resend = new Resend(process.env.ResendAPIKey);
const express = require('express');

const app = express();

app.use(express.json());
app.post('/send-email', async (req, res) =>{
    try{
        const {data, error} = await resend.emails.send({
            from: 'Ben Ibe FlowerShop',
            to: ['ralchad20067@gmail.com'],
            subject: 'Test Email - I Love Janine',
            html: '<h1> I Love You So So Much </h1>'
        });
        if(error){
            return res.status(400).json({ error });
        }
        res.status(200).json({ message: 'Email Sent!', data});
    }
    catch(err){
        res.status(500).json({ error: err.message});
    }
    
})
 