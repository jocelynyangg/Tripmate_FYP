const express = require('express');
const multer = require('multer');
const { uploadBlobToAzure } = require('../common/blob.js');

const app = express();

const storage = multer.memoryStorage();
const upload = multer({ storage });

app.post('/api/blob/upload', upload.single("file"), uploadBlobToAzure);

module.exports = app;