const express = require('express');
const { fetchTripById, create, update, fetchTripByUserId, createFromEnquiry, remove, getDeletedTrips, recoverTrip, getMemories, getAllCountries } = require("../controller/tripController");
const { ensureAuthenticated } = require('../middleware/passport');
const { fetchCountries } = require('../controller/placeController');

const app = express();

app.get('/api/trip/get/countries', fetchCountries);
app.get('/api/trip/get/all-countries', getAllCountries);
app.get('/api/trip/:id', ensureAuthenticated, fetchTripById);
app.get('/api/trip/u/get', ensureAuthenticated, fetchTripByUserId);
app.get('/api/trip/u/deleted', ensureAuthenticated, getDeletedTrips);
app.get('/api/trip/memories/:id', getMemories);
app.post('/api/trip/create', ensureAuthenticated, create);
app.post('/api/trip/update', update);
app.post('/api/trip/from-enquiry/:enquiryId', ensureAuthenticated, createFromEnquiry);
app.post('/api/trip/delete/:id', remove);
app.post('/api/trip/recover/:tripId', ensureAuthenticated, recoverTrip);

module.exports = app;