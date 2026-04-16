const express = require('express');
const router = express.Router();
const notificationController = require('../controller/notificationController');
const { ensureAuthenticated } = require('../middleware/passport');

// All routes require authentication
router.use(ensureAuthenticated);

// Get all notifications for current user
router.get('/', notificationController.getNotifications);

// Get unread count
router.get('/unread-count', notificationController.getUnreadCount);

// Mark single notification as read
router.put('/:notificationId/read', notificationController.markAsRead);

// Mark all notifications as read
router.put('/read-all', notificationController.markAllAsRead);

// Delete notification
router.delete('/:notificationId', notificationController.deleteNotification);

module.exports = router;
