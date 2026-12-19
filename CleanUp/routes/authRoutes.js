const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');

const { authIpLimiter, authEmailLimiter } = require('../middleware/rateLimiter');

const requireAuth = require('../middleware/requireAuth');

