const jwt = require('jsonwebtoken');
const db = require('../config/db');

exports.ensureAuthenticated = function ensureAuthenticated(req, res, next) {
    const token = req.cookies.tripmate_token;

    if (!token) return res.sendStatus(401);

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
}


exports.optionalAuthenticated = function optionalAuthenticated(req, res, next) {
    const token = req.cookies.tripmate_token;

    if (!token) return next();

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
}

// Admin middleware - checks if user is admin (group_id = 4)
exports.ensureAdmin = async function ensureAdmin(req, res, next) {
    const token = req.cookies.tripmate_token;

    if (!token) return res.status(401).json({ success: false, msg: "Unauthorized" });

    jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
        if (err) return res.status(403).json({ success: false, msg: "Forbidden" });
        
        try {
            // Check if user is admin (group_id = 4)
            const result = await db.query("SELECT group_id FROM users WHERE id = $1", [user.id]);
            
            if (result.rows.length === 0) {
                return res.status(404).json({ success: false, msg: "User not found" });
            }
            
            if (result.rows[0].group_id !== 4) {
                return res.status(403).json({ success: false, msg: "Admin access required" });
            }
            
            req.user = user;
            next();
        } catch (dbErr) {
            console.error("Admin check error:", dbErr);
            return res.status(500).json({ success: false, msg: "Server error" });
        }
    });
}