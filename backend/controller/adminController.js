const db = require('../config/db');
const bcrypt = require('bcrypt');
const bugReportModel = require('../models/bugReportModel');
const notificationModel = require('../models/notificationModel');
const adminLogModel = require('../models/adminLogModel');

// Get admin dashboard stats
exports.getDashboardStats = async (req, res) => {
    try {
        const usersCount = await db.query("SELECT COUNT(*) FROM users");
        const travelAgencyCount = await db.query("SELECT COUNT(*) FROM users WHERE group_id = 2");
        const openBugReports = await db.query("SELECT COUNT(*) FROM bug_reports WHERE status = 'open'");
        const totalTrips = await db.query("SELECT COUNT(*) FROM trip");

        return res.status(200).json({
            success: true,
            data: {
                totalUsers: parseInt(usersCount.rows[0].count),
                travelAgencies: parseInt(travelAgencyCount.rows[0].count),
                openBugReports: parseInt(openBugReports.rows[0].count),
                totalTrips: parseInt(totalTrips.rows[0].count)
            }
        });
    } catch (err) {
        console.error("Dashboard stats error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching dashboard stats" });
    }
};

// Create travel agency user
exports.createTravelAgency = async (req, res) => {
    try {
        const { name, username, email, password, requestId } = req.body;
        const adminId = req.user.id;

        // Validate required fields
        if (!name || !username || !email || !password) {
            return res.status(400).json({ 
                success: false, 
                msg: "All fields are required (name, username, email, password)" 
            });
        }

        // Check if username already exists
        const existingUsername = await db.query("SELECT id FROM users WHERE username = $1", [username]);
        if (existingUsername.rows.length > 0) {
            return res.status(400).json({ success: false, msg: "Username already taken" });
        }

        // Check if email already exists
        const existingEmail = await db.query("SELECT id FROM users WHERE email = $1", [email]);
        if (existingEmail.rows.length > 0) {
            return res.status(400).json({ success: false, msg: "Email already registered" });
        }

        // Hash password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Create user with group_id = 2 (travel agency)
        const result = await db.query(`
            INSERT INTO users (name, username, email, password, group_id, is_verified)
            VALUES ($1, $2, $3, $4, 2, $5)
            RETURNING id, name, username, email, group_id
        `, [name, username, email, hashedPassword, '1']);

        const newAccount = result.rows[0];

        // Log the action (fire-and-forget to reduce DB load)
        adminLogModel.createLog(
            adminId,
            'create_travel_agency',
            'user',
            newAccount.id.toString(),
            `Created travel agency account: ${name} (${email})`
        ).catch(err => console.error('Failed to log travel agency creation:', err));

        // If created from a request, update the request status
        if (requestId) {
            await adminLogModel.updateAgencyRequestStatus(requestId, 'completed', newAccount.id);
        }

        return res.status(201).json({
            success: true,
            msg: "Travel agency account created successfully",
            data: newAccount
        });
    } catch (err) {
        console.error("Create travel agency error:", err);
        return res.status(500).json({ success: false, msg: "Error creating travel agency account" });
    }
};

// Get all travel agencies
exports.getTravelAgencies = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT id, name, username, email, profile_photo, group_id
            FROM users 
            WHERE group_id = 2
            ORDER BY id DESC
        `);

        return res.status(200).json({
            success: true,
            data: result.rows
        });
    } catch (err) {
        console.error("Get travel agencies error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching travel agencies" });
    }
};

// Get all bug reports
exports.getBugReports = async (req, res) => {
    try {
        const { status } = req.query;
        
        let query = `
            SELECT br.*, u.name as user_name, u.username, u.email
            FROM bug_reports br
            LEFT JOIN users u ON br.user_id = u.id
        `;
        const params = [];
        
        if (status && status !== 'all') {
            query += ` WHERE br.status = $1`;
            params.push(status);
        }
        
        query += ` ORDER BY br.created_at DESC`;
        
        const result = await db.query(query, params);

        return res.status(200).json({
            success: true,
            data: result.rows
        });
    } catch (err) {
        console.error("Get bug reports error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching bug reports" });
    }
};

// Update bug report status
exports.updateBugReportStatus = async (req, res) => {
    try {
        const { reportId } = req.params;
        const { status } = req.body;

        const validStatuses = ['open', 'in_progress', 'resolved', 'closed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                msg: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
            });
        }

        // Set resolved_at timestamp when status changes to resolved, clear it otherwise
        let result;
        if (status === 'resolved') {
            result = await db.query(`
                UPDATE bug_reports 
                SET status = $1, 
                    updated_at = CURRENT_TIMESTAMP,
                    resolved_at = CURRENT_TIMESTAMP
                WHERE report_id = $2
                RETURNING *
            `, [status, reportId]);
        } else {
            result = await db.query(`
                UPDATE bug_reports 
                SET status = $1, 
                    updated_at = CURRENT_TIMESTAMP,
                    resolved_at = NULL
                WHERE report_id = $2
                RETURNING *
            `, [status, reportId]);
        }

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, msg: "Bug report not found" });
        }

        // Create notification for the user who reported the bug
        const bugReport = result.rows[0];
        if (bugReport.user_id) {
            const statusMessages = {
                'open': 'Your bug report has been reopened.',
                'in_progress': 'Your bug report is now being reviewed by our team.',
                'resolved': 'Great news! Your bug report has been resolved.',
                'closed': 'Your bug report has been closed.'
            };
            
            try {
                await notificationModel.createNotification(
                    bugReport.user_id,
                    'bug_report',
                    'Bug Report Update',
                    statusMessages[status],
                    reportId
                );
                console.log("Notification created for user:", bugReport.user_id);
            } catch (notifErr) {
                console.error("Failed to create notification:", notifErr);
            }
        } else {
            console.log("No user_id found in bug report:", bugReport);
        }

        // Log the admin action (fire-and-forget to reduce DB load)
        adminLogModel.createLog(
            req.user.id,
            'update_bug_status',
            'bug_report',
            reportId,
            `Changed bug report status to: ${status}`
        ).catch(err => console.error('Failed to log bug status update:', err));

        return res.status(200).json({
            success: true,
            msg: "Bug report status updated",
            data: result.rows[0]
        });
    } catch (err) {
        console.error("Update bug report error:", err);
        return res.status(500).json({ success: false, msg: "Error updating bug report" });
    }
};

// Delete bug report
exports.deleteBugReport = async (req, res) => {
    try {
        const { reportId } = req.params;

        const result = await db.query(`
            DELETE FROM bug_reports WHERE report_id = $1 RETURNING report_id
        `, [reportId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, msg: "Bug report not found" });
        }

        // Log the admin action (fire-and-forget to reduce DB load)
        adminLogModel.createLog(
            req.user.id,
            'delete_bug_report',
            'bug_report',
            reportId,
            `Deleted bug report #${reportId}`
        ).catch(err => console.error('Failed to log bug report deletion:', err));

        return res.status(200).json({
            success: true,
            msg: "Bug report deleted"
        });
    } catch (err) {
        console.error("Delete bug report error:", err);
        return res.status(500).json({ success: false, msg: "Error deleting bug report" });
    }
};

// Get all users (for admin management)
exports.getAllUsers = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT u.id, u.name, u.username, u.email, u.profile_photo, u.group_id, ug.name as group_name
            FROM users u
            LEFT JOIN user_group ug ON u.group_id = ug.id
            ORDER BY u.id DESC
        `);

        return res.status(200).json({
            success: true,
            data: result.rows
        });
    } catch (err) {
        console.error("Get all users error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching users" });
    }
};

// API Health Check
exports.getApiHealth = async (req, res) => {
    const healthResults = [];

    // 1. Check PostgreSQL Database
    const dbStart = Date.now();
    try {
        await db.query("SELECT 1");
        healthResults.push({
            service: "PostgreSQL Database",
            status: "online",
            responseTime: Date.now() - dbStart,
            lastChecked: new Date().toISOString()
        });
    } catch (err) {
        healthResults.push({
            service: "PostgreSQL Database",
            status: "offline",
            responseTime: null,
            lastChecked: new Date().toISOString(),
            error: err.message
        });
    }

    // 2. Check Google Gemini AI
    const geminiStart = Date.now();
    try {
        const { GoogleGenerativeAI } = require("@google/generative-ai");
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
        await model.generateContent("Hello");
        healthResults.push({
            service: "Google Gemini AI",
            status: "online",
            responseTime: Date.now() - geminiStart,
            lastChecked: new Date().toISOString()
        });
    } catch (err) {
        healthResults.push({
            service: "Google Gemini AI",
            status: "offline",
            responseTime: null,
            lastChecked: new Date().toISOString(),
            error: err.message
        });
    }

    // 3. Check Cloudinary
    const cloudinaryStart = Date.now();
    try {
        const cloudinary = require("cloudinary").v2;
        await cloudinary.api.ping();
        healthResults.push({
            service: "Cloudinary",
            status: "online",
            responseTime: Date.now() - cloudinaryStart,
            lastChecked: new Date().toISOString()
        });
    } catch (err) {
        healthResults.push({
            service: "Cloudinary",
            status: "offline",
            responseTime: null,
            lastChecked: new Date().toISOString(),
            error: err.message
        });
    }

    // 4. Check Google Places API
    const placesStart = Date.now();
    try {
        const axios = require("axios");
        const apiKey = process.env.API_KEY; // Same key used in chatController
        if (!apiKey) {
            healthResults.push({
                service: "Google Places API",
                status: "offline",
                responseTime: null,
                lastChecked: new Date().toISOString(),
                error: "API_KEY not configured in .env"
            });
        } else {
            const response = await axios.get(
                `https://maps.googleapis.com/maps/api/place/textsearch/json?query=test&key=${apiKey}`,
                { timeout: 5000 }
            );
            if (response.data.status === "OK" || response.data.status === "ZERO_RESULTS") {
                healthResults.push({
                    service: "Google Places API",
                    status: "online",
                    responseTime: Date.now() - placesStart,
                    lastChecked: new Date().toISOString()
                });
            } else {
                healthResults.push({
                    service: "Google Places API",
                    status: "error",
                    responseTime: Date.now() - placesStart,
                    lastChecked: new Date().toISOString(),
                    error: response.data.status
                });
            }
        }
    } catch (err) {
        healthResults.push({
            service: "Google Places API",
            status: "offline",
            responseTime: null,
            lastChecked: new Date().toISOString(),
            error: err.message
        });
    }

    return res.status(200).json({
        success: true,
        data: healthResults
    });
};

// ============ Agency Request Endpoints ============

// Create agency request
exports.createAgencyRequest = async (req, res) => {
    try {
        const { contact_email, agency_name, notes } = req.body;
        const adminId = req.user.id;

        if (!contact_email) {
            return res.status(400).json({ 
                success: false, 
                msg: "Email is required" 
            });
        }

        const result = await adminLogModel.createAgencyRequest(adminId, contact_email, agency_name, notes);

        // Log the action (fire-and-forget to reduce DB load)
        adminLogModel.createLog(
            adminId,
            'create_agency_request',
            'agency_request',
            result.request_id,
            `Created agency request for: ${agency_name || contact_email}`
        ).catch(err => console.error('Failed to log agency request creation:', err));

        return res.status(201).json({
            success: true,
            msg: "Agency request created",
            data: result
        });
    } catch (err) {
        console.error("Create agency request error:", err);
        return res.status(500).json({ success: false, msg: "Error creating agency request" });
    }
};

// Get all agency requests
exports.getAgencyRequests = async (req, res) => {
    try {
        const { status } = req.query;
        const result = await adminLogModel.getAgencyRequests(status || 'all');

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (err) {
        console.error("Get agency requests error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching agency requests" });
    }
};

// Update agency request status
exports.updateAgencyRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const { status } = req.body;

        const validStatuses = ['pending', 'contacted', 'completed', 'cancelled'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                success: false, 
                msg: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
            });
        }

        const result = await adminLogModel.updateAgencyRequestStatus(requestId, status);
        
        if (!result) {
            return res.status(404).json({ success: false, msg: "Agency request not found" });
        }

        // Log the action (fire-and-forget to reduce DB load)
        adminLogModel.createLog(
            req.user.id,
            'update_agency_request',
            'agency_request',
            requestId,
            `Changed agency request status to: ${status}`
        ).catch(err => console.error('Failed to log agency request update:', err));

        return res.status(200).json({
            success: true,
            msg: "Agency request updated",
            data: result
        });
    } catch (err) {
        console.error("Update agency request error:", err);
        return res.status(500).json({ success: false, msg: "Error updating agency request" });
    }
};

// Get single agency request by ID
exports.getAgencyRequestById = async (req, res) => {
    try {
        const { requestId } = req.params;
        const result = await adminLogModel.getAgencyRequestById(requestId);

        if (!result) {
            return res.status(404).json({ success: false, msg: "Agency request not found" });
        }

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (err) {
        console.error("Get agency request error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching agency request" });
    }
};

// ============ Admin Activity Logs Endpoints ============

// Get admin activity logs
exports.getAdminLogs = async (req, res) => {
    try {
        const { actionType, limit = 100 } = req.query;
        const result = await adminLogModel.getLogs(actionType || null, parseInt(limit));

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (err) {
        console.error("Get admin logs error:", err);
        return res.status(500).json({ success: false, msg: "Error fetching admin logs" });
    }
};
