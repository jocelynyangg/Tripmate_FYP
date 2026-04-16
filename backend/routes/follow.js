const express = require('express');
const { ensureAuthenticated } = require('../middleware/passport.js');
const { followUser, fetchFollowers, fetchFollowing, unfollowUser } = require('../controller/followController.js');

const app = express.Router();

app.get('/api/follow/followers/:id', ensureAuthenticated, fetchFollowers);
app.get('/api/follow/following/:id', ensureAuthenticated, fetchFollowing);
app.post('/api/follow/follow/:id', ensureAuthenticated, followUser);
app.post('/api/follow/unfollow/:id', ensureAuthenticated, unfollowUser);

module.exports = app;