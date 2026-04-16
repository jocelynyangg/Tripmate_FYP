const notificationModel = require('../models/notificationModel');

// Get user notifications
exports.getNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const notifications = await notificationModel.getUserNotifications(userId);
        const unreadCount = await notificationModel.getUnreadCount(userId);

        return res.status(200).json({
            success: true,
            data: {
                notifications,
                unreadCount
            }
        });
    } catch (err) {
        console.error("Get notifications error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching notifications" });
    }
};

// Get unread count only
exports.getUnreadCount = async (req, res) => {
    try {
        const userId = req.user.id;
        const unreadCount = await notificationModel.getUnreadCount(userId);

        return res.status(200).json({
            success: true,
            data: { unreadCount }
        });
    } catch (err) {
        console.error("Get unread count error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching unread count" });
    }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
    try {
        const userId = req.user.id;
        const { notificationId } = req.params;

        const notification = await notificationModel.markAsRead(notificationId, userId);
        
        if (!notification) {
            return res.status(404).json({ success: false, msg: "Notification not found" });
        }

        return res.status(200).json({
            success: true,
            msg: "Notification marked as read",
            data: notification
        });
    } catch (err) {
        console.error("Mark as read error:", err);
        return res.status(500).json({ success: false, msg: "Error marking notification as read" });
    }
};

// Mark all as read
exports.markAllAsRead = async (req, res) => {
    try {
        const userId = req.user.id;
        await notificationModel.markAllAsRead(userId);

        return res.status(200).json({
            success: true,
            msg: "All notifications marked as read"
        });
    } catch (err) {
        console.error("Mark all as read error:", err);
        return res.status(500).json({ success: false, msg: "Error marking notifications as read" });
    }
};

// Delete notification
exports.deleteNotification = async (req, res) => {
    try {
        const userId = req.user.id;
        const { notificationId } = req.params;

        await notificationModel.deleteNotification(notificationId, userId);

        return res.status(200).json({
            success: true,
            msg: "Notification deleted"
        });
    } catch (err) {
        console.error("Delete notification error:", err);
        return res.status(500).json({ success: false, msg: "Error deleting notification" });
    }
};
