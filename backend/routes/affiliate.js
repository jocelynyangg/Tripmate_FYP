const express = require('express');
const { ensureAuthenticated } = require('../middleware/passport');
const { create, send, fetchAllAffiliates, fetchRecentAffiliates, fetchTopBookingPackage, fetchAffiliateMetrics, updateComm, fetchPackage, checkAffiliate, createComm, fetchAffiliateBookings, fetchAgencyCommission, fetchCreatorCommission, addWithdrawal, fetchTransactions } = require('../controller/affiliateController');

const app = express();

app.get('/api/affiliate/all', ensureAuthenticated, fetchAllAffiliates);
app.get('/api/affiliate/recent', ensureAuthenticated, fetchRecentAffiliates);
app.get('/api/affiliate/top-packages', ensureAuthenticated, fetchTopBookingPackage);
app.get('/api/affiliate/metrics', ensureAuthenticated, fetchAffiliateMetrics);
app.post('/api/affiliate/create', ensureAuthenticated, create);
app.post('/api/affiliate/send-email', ensureAuthenticated, send);
app.get('/api/affiliate/get-package/:unique_id', fetchPackage);
app.post('/api/affiliate/check-affiliate', ensureAuthenticated, checkAffiliate);
app.get('/api/affiliate/bookings/:affiliate_id', ensureAuthenticated, fetchAffiliateBookings);
app.get('/api/commission/agency/all', ensureAuthenticated, fetchAgencyCommission);
app.get('/api/commission/creator/all', ensureAuthenticated, fetchCreatorCommission);
app.get('/api/affiliate/creator/transactions', ensureAuthenticated, fetchTransactions);
app.post('/api/commission/create', ensureAuthenticated, createComm);
app.post('/api/withdrawal/create', ensureAuthenticated, addWithdrawal);
app.post('/api/commission/update/:affiliate_id', ensureAuthenticated, updateComm);

module.exports = app;