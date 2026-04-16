const express = require('express');
const { fetchPlaces, optimizeRoute, fetchCountries, filterPlace } = require('../controller/placeController');

const app = express.Router();

app.get('/api/places/all', fetchPlaces);
app.post('/api/places/optimize-route', optimizeRoute);
app.get('/api/places/all-countries', fetchCountries);
app.get('/api/places/filter/:place', filterPlace);

module.exports = app;