const db = require('../config/db.js');

exports.getUserGroupId = async function getUserGroupId() {
    const result = await db.query("SELECT id FROM user_group WHERE name = $1", ['user']);
    return result.rows[0].id;
}