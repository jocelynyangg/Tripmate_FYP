const db = require("../config/db");

// Create a new chat session
exports.createSession = async (userId = null) => {
  try {
    const query = `
      INSERT INTO chat_sessions (user_id, messages)
      VALUES ($1, '[]'::jsonb)
      RETURNING session_id, user_id, messages, created_at, updated_at
    `;
    const result = await db.query(query, [userId]);
    return result.rows[0];
  } catch (err) {
    console.error("Error creating chat session:", err);
    throw err;
  }
};

// Get a chat session by session_id
exports.getSession = async (sessionId) => {
  try {
    const query = `
      SELECT session_id, user_id, messages, created_at, updated_at
      FROM chat_sessions
      WHERE session_id = $1
    `;
    const result = await db.query(query, [sessionId]);
    return result.rows[0] || null;
  } catch (err) {
    console.error("Error getting chat session:", err);
    throw err;
  }
};

// Update chat session with new messages
exports.updateSession = async (sessionId, messages) => {
  try {
    const query = `
      UPDATE chat_sessions
      SET messages = $1::jsonb
      WHERE session_id = $2
      RETURNING session_id, user_id, messages, created_at, updated_at
    `;
    const result = await db.query(query, [JSON.stringify(messages), sessionId]);
    return result.rows[0] || null;
  } catch (err) {
    console.error("Error updating chat session:", err);
    throw err;
  }
};

// Get all sessions for a user (optional, for showing session history)
exports.getUserSessions = async (userId, limit = 10) => {
  try {
    const query = `
      SELECT session_id, user_id, messages, created_at, updated_at
      FROM chat_sessions
      WHERE user_id = $1
      ORDER BY updated_at DESC
      LIMIT $2
    `;
    const result = await db.query(query, [userId, limit]);
    return result.rows;
  } catch (err) {
    console.error("Error getting user sessions:", err);
    throw err;
  }
};

// Delete a chat session
exports.deleteSession = async (sessionId) => {
  try {
    const query = `
      DELETE FROM chat_sessions
      WHERE session_id = $1
      RETURNING session_id
    `;
    const result = await db.query(query, [sessionId]);
    return result.rows[0] || null;
  } catch (err) {
    console.error("Error deleting chat session:", err);
    throw err;
  }
};
