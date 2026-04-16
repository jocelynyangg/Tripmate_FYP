const db = require('../config/db.js');

exports.getFollowers = async function getFollowers(id) {
    const result = await db.query(`
        SELECT u.* 
        FROM user_follows AS uf
        INNER JOIN users AS u ON u.id = uf.follower_id
        WHERE following_id = $1
    `, [id]);
    
    return result.rows;
};

exports.getFollowing = async function getFollowing(id) {
    const result = await db.query(`
        SELECT u.* 
        FROM user_follows AS uf
        INNER JOIN users AS u ON u.id = uf.following_id
        WHERE follower_id = $1
    `, [id]);
    
    return result.rows;
};

exports.createFollow = async function createFollow(id, following_id) {
    const result = await db.query(`
        INSERT INTO user_follows (follower_id, following_id, created_at)
        VALUES ($1, $2, NOW())
        RETURNING follower_id
    `, [id, following_id]);

    return result.rows[0].follower_id;
};

exports.deleteFollow = async function deleteFollow(id, following_id) {
    await db.query(`
        DELETE from user_follows
        WHERE follower_id = $1 AND following_id = $2
    `, [id, following_id]);

    return true;
};

exports.isFollowing = async function isFollowing(currentUserId, targetUserId) {
    const result = await db.query(`
        SELECT 1 FROM user_follows 
        WHERE follower_id = $1 AND following_id = $2 
        LIMIT 1
    `, [currentUserId, targetUserId]);
    
    return result.rows.length > 0;
}