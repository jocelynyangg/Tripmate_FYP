const express = require('express');
const multer = require("multer");
const upload = multer();
const { fetchPosts, create, remove, fetchUserPosts, addComment, fetchComments, fetchLikes, likePost, unlikePost, fetchPost, update, fetchPublicPosts } = require('../controller/contentController');
const { ensureAuthenticated, optionalAuthenticated } = require('../middleware/passport');

const app = express.Router();

app.get('/api/content/all', optionalAuthenticated, fetchPosts);
app.get('/api/content/public/all', fetchPublicPosts);
app.get('/api/content/get/:id', ensureAuthenticated, fetchPost);
app.get('/api/content/u/get/:profile_u_id', ensureAuthenticated, fetchUserPosts);
app.post('/api/content/create', ensureAuthenticated, upload.array("images",10), create);
app.post('/api/content/update/:id', ensureAuthenticated, upload.array("images",10), update);
app.post('/api/content/delete/:id', remove);
app.get('/api/content/comment/all/:id', fetchComments);
app.post('/api/content/comment/add', ensureAuthenticated, addComment);
app.get('/api/content/like/all/:id', fetchLikes);
app.post('/api/content/like/add/:id', ensureAuthenticated, likePost);
app.post('/api/content/like/remove/:id', ensureAuthenticated, unlikePost);

module.exports = app;