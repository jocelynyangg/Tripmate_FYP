// backend/models/multimediaModel.js
const pool = require("../config/db");


async function createMultimedia({
    trip_id,
    place_id,
    user_id,
    cloudinary_public_id,
    url,
    title,
    media_type,
    place_name,
    accuracy_m,
    lat,
    lng,
    created_at,
    address
}) {
    // optional: basic defaults
    const result = await pool.query(
        `
            INSERT INTO multimedia
                (trip_id,
                place_id,
                user_id,
                cloudinary_public_id,
                url,
                title,
                media_type,
                place_name,
                accuracy_m,
                lat,
                lng,
                created_at,
                address)
            VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12, NOW()), $13)
            RETURNING *;
    `,
        [
            trip_id ?? null,
            place_id ?? null,
            user_id,
            cloudinary_public_id,
            url,
            title,
            media_type,
            place_name,
            accuracy_m,
            lat,
            lng,
            created_at ?? null,
            address ?? null
        ]
    );

    return {
        success: true,
        data: result.rows[0],
    };
}

async function updateMultimedia(media_id, place_id, place_name, lat, lng) {
    await pool.query(`
        UPDATE multimedia
        SET place_id = $1, place_name = $2, lat = $3, lng = $4
        WHERE media_id = $5
    `, [place_id, place_name, lat, lng, media_id])
    return true;
}

module.exports = {
    createMultimedia,
    updateMultimedia
};
