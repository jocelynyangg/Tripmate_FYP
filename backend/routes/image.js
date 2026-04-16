const express = require('express');
const { fetchImages, fetchPlacesImages, fetchPlaceImage, fetchExploreCountries } = require('../controller/imageController');

const app = express.Router();

app.get('/api/images/all', fetchImages);
app.get('/api/images/places/:place_id', fetchPlaceImage);
app.get('/api/images/places/all/:place_id', fetchPlacesImages);
app.get('/api/images/all-explore-countries', fetchExploreCountries);

module.exports = app;