const express = require('express');
const router = express.Router();
const adminController = require('../controller/adminController');
const { ensureAdmin } = require('../middleware/passport');

// All admin routes require admin authentication
router.use(ensureAdmin);

// Dashboard stats
router.get('/dashboard', adminController.getDashboardStats);

// Travel Agency Management
router.post('/travel-agency', adminController.createTravelAgency);
router.get('/travel-agencies', adminController.getTravelAgencies);

// Bug Report Management
router.get('/bug-reports', adminController.getBugReports);
router.put('/bug-reports/:reportId', adminController.updateBugReportStatus);
router.delete('/bug-reports/:reportId', adminController.deleteBugReport);

// User Management
router.get('/users', adminController.getAllUsers);

// API Health Check
router.get('/api-health', adminController.getApiHealth);

// Agency Request Management
router.post('/agency-requests', adminController.createAgencyRequest);
router.get('/agency-requests', adminController.getAgencyRequests);
router.get('/agency-requests/:requestId', adminController.getAgencyRequestById);
router.put('/agency-requests/:requestId', adminController.updateAgencyRequest);

// Admin Activity Logs
router.get('/logs', adminController.getAdminLogs);

module.exports = router;
