const db = require('../config/db.js');

exports.getAllPosts = async function getAllPosts(user_id) {
    const result = await db.query(`
        SELECT u.name, u.username, u.profile_photo, u.email, c.*, t.id AS trip_id, t.title AS trip_planner, 
        count(DISTINCT cc.id) AS comment_count, 
        count(DISTINCT l.id) AS like_count,
        CASE 
            WHEN ul.id IS NOT NULL THEN true 
            ELSE false 
        END AS is_liked
        FROM content c
        INNER JOIN users u ON u.id = c.user_id
		LEFT JOIN content_post_comments cc ON cc.content_id = c.id
		LEFT JOIN content_post_likes l ON l.content_id = c.id
        LEFT JOIN content_post_likes ul ON ul.content_id = c.id AND ul.user_id = $1
        LEFT JOIN trip t ON t.id = c.trip_id
        WHERE c.del_status = '0'
        GROUP BY u.id, c.id, ul.id, t.id
        ORDER BY created_date
    `, [user_id]);
    return result.rows;
};

exports.getAllPublicPosts = async function getAllPublicPosts() {
    const result = await db.query(`
        SELECT u.name, u.username, u.profile_photo, u.email, c.*, t.id AS trip_id, t.title AS trip_planner, 
        count(DISTINCT cc.id) AS comment_count, 
        count(DISTINCT l.id) AS like_count
        FROM content c
        INNER JOIN users u ON u.id = c.user_id
		LEFT JOIN content_post_comments cc ON cc.content_id = c.id
		LEFT JOIN content_post_likes l ON l.content_id = c.id
        LEFT JOIN trip t ON t.id = c.trip_id
        WHERE c.del_status = '0'
        GROUP BY u.id, c.id, t.id
        ORDER BY created_date
    `, []);
    return result.rows;
};

exports.getUserPosts = async function getUserPosts(username) {
    const result = await db.query(`
        SELECT u.name, u.username, u.profile_photo, u.email, c.*, t.id AS trip_id, count(cc.*) AS comment_count, count(l.*) AS like_count,
        t.title AS trip_planner
        FROM content c
        INNER JOIN users u ON u.id = c.user_id
		LEFT JOIN content_post_comments cc ON cc.content_id = c.id
		LEFT JOIN content_post_likes l ON l.content_id = c.id
        LEFT JOIN trip t ON t.id = c.trip_id
        WHERE c.del_status = '0' and u.username = $1
        GROUP BY u.id, c.id, t.id
        ORDER BY created_date
    `, [username]);
    return result.rows;
};

exports.getPost = async function getPost(user_id, content_id) {
    const result = await db.query(`
        SELECT u.name, u.username, u.profile_photo, u.email, c.*, t.id AS trip_id, t.title AS trip_planner, 
        count(DISTINCT cc.id) AS comment_count, 
        count(DISTINCT l.id) AS like_count,
        CASE 
            WHEN ul.id IS NOT NULL THEN true 
            ELSE false 
        END AS is_liked
        FROM content c
        INNER JOIN users u ON u.id = c.user_id
		LEFT JOIN content_post_comments cc ON cc.content_id = c.id
		LEFT JOIN content_post_likes l ON l.content_id = c.id
        LEFT JOIN content_post_likes ul ON ul.content_id = c.id AND ul.user_id = $1
        LEFT JOIN trip t ON t.id = c.trip_id
        WHERE c.del_status = '0' AND c.id = $2
        GROUP BY u.id, c.id, ul.id, t.id
        ORDER BY created_date
    `, [user_id, content_id]);
    return result.rows[0];
};

exports.getPostMedia = async function getPostMedia(content_ids) {
    const result = await db.query(`
        SELECT *
        FROM content_media
        WHERE content_id = ANY($1)
        ORDER BY content_id, media_order    
    `, [content_ids]);
    return result.rows;
}

exports.getPostMediaById = async function getPostMedia(content_id) {
    const result = await db.query(`
        SELECT *
        FROM content_media
        WHERE content_id = $1
        ORDER BY content_id, media_order    
    `, [content_id]);
    return result.rows;
}

exports.createPost = async function createPost(user_id, post) {
    const { caption, location, trip_id, cover_image } = post;

    const result = await db.query(`
        INSERT INTO content (user_id, location, caption, trip_id, cover_image)    
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
    `, [user_id, location, caption, trip_id, cover_image]);

    return result.rows[0].id;
};

exports.createContentMedia = async function createContentMedia(media) {
    await db.query(`
        INSERT INTO content_media (content_id, media_url, media_type, media_order)
        VALUES ($1, $2, $3, $4)
    `, [media.content_id, media.media_url, media.media_type, media.media_order]);
}

exports.deleteContentMedia = async function deleteContentMedia(media_url) {
    await db.query(`
        DELETE FROM content_media
        WHERE media_url = $1
    `, [media_url]);

    return true;
}

exports.updatePost = async function updatePost(content_id, post) {
    const { location, caption, trip_id } = post;

    await db.query(`
        UPDATE content 
        SET location = $1, caption = $2, trip_id = $3
        WHERE id = $4
    `, [location, caption, trip_id, content_id]);

    return true;
};

exports.deletePost = async function deletePost(id) {
    await db.query(`
        UPDATE content
        SET del_status = $1, del_date = NOW()
        WHERE id = $2
    `, [1, id]);

    return true;
}

exports.getPostComments = async function getPostComments(content_id) {
    const result = await db.query(`
        SELECT u.name, u.profile_photo, c.*
        FROM content_post_comments c
        INNER JOIN users u ON u.id = c.user_id
        WHERE content_id = $1
        ORDER BY created_date
    `, [content_id]);
    return result.rows;
}

exports.createComment = async function createComment(user_id, add_comment) {
    const { content_id, comment } = add_comment;

    const result = await db.query(`
        INSERT INTO content_post_comments (content_id, user_id, comment)    
        VALUES ($1, $2, $3)
        RETURNING id
    `, [content_id, user_id, comment]);

    return result.rows[0].id;
}

exports.getPostLikes = async function getPostLikes(content_id) {
    const result = await db.query(`
        SELECT u.name, u.profile_photo, l.*
        FROM content_post_likes l
        INNER JOIN users u ON u.id = c.user_id
        WHERE content_id = $1
        ORDER BY created_date
    `, [content_id]);
    return result.rows;
}

exports.createLike = async function createLike(user_id, content_id) {
    const result = await db.query(`
        INSERT INTO content_post_likes (content_id, user_id)    
        VALUES ($1, $2)
        RETURNING id
    `, [content_id, user_id]);

    return result.rows[0].id;
}

exports.deleteLike = async function deleteLike(user_id, content_id) {
    const result = await db.query(`
        DELETE FROM content_post_likes  
        WHERE content_id = $1 AND user_id = $2
    `, [content_id, user_id]);

    return true;
}
