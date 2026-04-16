const db = require('../config/db');

// Create an admin log entry (automatic)
exports.createLog = async (adminId, actionType, targetType, targetId, details) => {
    try {
        console.log("Creating admin log:", { adminId, actionType, targetType, targetId, details });
        const result = await db.query(`
            INSERT INTO admin_logs (admin_id, action_type, target_type, target_id, details)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `, [adminId, actionType, targetType, targetId, details]);
        console.log("Admin log created:", result.rows[0]);
        return result.rows[0];
    } catch (err) {
        console.error("Failed to create admin log:", err);
        return null;
    }
};

// Get all admin logs
exports.getLogs = async (actionType = null, limit = 100) => {
    let query = `
        SELECT al.*, u.name as admin_name, u.email as admin_email
        FROM admin_logs al
        LEFT JOIN users u ON al.admin_id = u.id
    `;
    const params = [];
    
    if (actionType) {
        query += ` WHERE al.action_type = $1`;
        params.push(actionType);
        query += ` ORDER BY al.created_at DESC LIMIT $2`;
        params.push(limit);
    } else {
        query += ` ORDER BY al.created_at DESC LIMIT $1`;
        params.push(limit);
    }
    
    const result = await db.query(query, params);
    return result.rows;
};

// Agency Requests

// Create agency request (adminId, email, agency_name, notes)
exports.createAgencyRequest = async (adminId, contactEmail, agencyName, notes) => {
    const result = await db.query(`
        INSERT INTO agency_requests (created_by, contact_email, agency_name, notes, status)
        VALUES ($1, $2, $3, $4, 'pending')
        RETURNING *
    `, [adminId, contactEmail, agencyName, notes]);
    return result.rows[0];
};

// Get all agency requests
exports.getAgencyRequests = async (status = 'all') => {
    let query = `
        SELECT ar.*, u.name as created_by_name
        FROM agency_requests ar
        LEFT JOIN users u ON ar.created_by = u.id
    `;
    const params = [];
    
    if (status && status !== 'all') {
        query += ` WHERE ar.status = $1`;
        params.push(status);
    }
    
    query += ` ORDER BY ar.created_at DESC`;
    
    const result = await db.query(query, params);
    return result.rows;
};

// Update agency request status
exports.updateAgencyRequestStatus = async (requestId, status, accountId = null) => {
    let query, params;
    
    if (status === 'completed' && accountId) {
        query = `
            UPDATE agency_requests 
            SET status = $1, completed_at = CURRENT_TIMESTAMP, account_id = $2
            WHERE request_id = $3
            RETURNING *
        `;
        params = [status, accountId, requestId];
    } else {
        query = `
            UPDATE agency_requests 
            SET status = $1
            WHERE request_id = $2
            RETURNING *
        `;
        params = [status, requestId];
    }
    
    const result = await db.query(query, params);
    return result.rows[0];
};

// Get agency request by ID
exports.getAgencyRequestById = async (requestId) => {
    const result = await db.query(`
        SELECT * FROM agency_requests WHERE request_id = $1
    `, [requestId]);
    return result.rows[0];
};
