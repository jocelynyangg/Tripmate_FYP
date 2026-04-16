const db = require('../config/db');

// Create a notification
exports.createNotification = async (userId, type, title, message, referenceId = null) => {
    const result = await db.query(`
        INSERT INTO notifications (user_id, type, title, message, reference_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
    `, [userId, type, title, message, referenceId]);
    return result.rows[0];
};

// Get notifications for a user
exports.getUserNotifications = async (userId, limit = 20) => {
    const result = await db.query(`
        SELECT * FROM notifications 
        WHERE user_id = $1 
        ORDER BY created_at DESC 
        LIMIT $2
    `, [userId, limit]);
    return result.rows;
};

// Get unread count
exports.getUnreadCount = async (userId) => {
    const result = await db.query(`
        SELECT COUNT(*) FROM notifications 
        WHERE user_id = $1 AND is_read = FALSE
    `, [userId]);
    return parseInt(result.rows[0].count);
};

// Mark notification as read
exports.markAsRead = async (notificationId, userId) => {
    const result = await db.query(`
        UPDATE notifications 
        SET is_read = TRUE 
        WHERE notification_id = $1 AND user_id = $2
        RETURNING *
    `, [notificationId, userId]);
    return result.rows[0];
};

// Mark all as read for a user
exports.markAllAsRead = async (userId) => {
    await db.query(`
        UPDATE notifications 
        SET is_read = TRUE 
        WHERE user_id = $1 AND is_read = FALSE
    `, [userId]);
    return true;
};

// Delete a notification
exports.deleteNotification = async (notificationId, userId) => {
    await db.query(`
        DELETE FROM notifications 
        WHERE notification_id = $1 AND user_id = $2
    `, [notificationId, userId]);
    return true;
};
