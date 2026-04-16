const express = require('express');
const { register, login, logout, verifyEmail } = require('../controller/authController.js');

const app = express();

app.post('/api/auth/register', register);
app.post('/api/auth/login', login);
app.post('/api/auth/logout', logout);
app.get('/api/auth/verify/:token', verifyEmail);

module.exports = app;