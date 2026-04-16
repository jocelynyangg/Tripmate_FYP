const db = require("../config/db");
const adminLogModel = require("./adminLogModel");

// Create a new bug report
exports.createBugReport = async (userId = null, sessionId = null, description) => {
  try {
    const query = `
      INSERT INTO bug_reports (user_id, session_id, description)
      VALUES ($1, $2, $3)
      RETURNING report_id, user_id, session_id, description, status, created_at, updated_at
    `;
    const result = await db.query(query, [userId, sessionId, description]);
    const bugReport = result.rows[0];

    // Log the bug report creation (fire-and-forget to reduce DB load)
    adminLogModel.createLog(
      userId,
      'user_report_bug',
      'bug_report',
      bugReport.report_id,
      `User reported bug: ${description.substring(0, 100)}${description.length > 100 ? '...' : ''}`
    ).catch(err => console.error('Failed to log bug report:', err));

    return bugReport;
  } catch (err) {
    console.error("Error creating bug report:", err);
    throw err;
  }
};

// Get all bug reports (for admin)
exports.getAllBugReports = async (status = null, limit = 50) => {
  try {
    let query = `
      SELECT report_id, user_id, session_id, description, status, created_at, updated_at
      FROM bug_reports
    `;
    const params = [];
    
    if (status) {
      query += ` WHERE status = $1`;
      params.push(status);
    }
    
    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
    params.push(limit);
    
    const result = await db.query(query, params);
    return result.rows;
  } catch (err) {
    console.error("Error getting bug reports:", err);
    throw err;
  }
};

// Update bug report status
exports.updateBugReportStatus = async (reportId, status) => {
  try {
    const query = `
      UPDATE bug_reports
      SET status = $1
      WHERE report_id = $2
      RETURNING report_id, user_id, session_id, description, status, created_at, updated_at
    `;
    const result = await db.query(query, [status, reportId]);
    return result.rows[0] || null;
  } catch (err) {
    console.error("Error updating bug report:", err);
    throw err;
  }
};
