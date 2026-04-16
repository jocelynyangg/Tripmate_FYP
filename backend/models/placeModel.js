const db = require('../config/db.js');

exports.getAllPlaces = async function getAllPlaces() {
    const result = await db.query(`
        SELECT 
            p.*, 
            s.image_url AS selected_image,
            COALESCE(JSON_AGG(i.*) FILTER (WHERE i.id IS NOT NULL), '[]') AS images
        FROM places AS p
        LEFT JOIN images AS i ON i.ref_id = p.id and type = 'place'
        LEFT JOIN images AS s ON s.id = p.image_id
        GROUP BY p.id, s.image_url
    `);
    return result.rows;
};

exports.getPlace = async function getPlace(place) {
    const result = await db.query(`
        SELECT 
            p.*, 
            s.image_url AS selected_image,
            COALESCE(JSON_AGG(i.*) FILTER (WHERE i.id IS NOT NULL), '[]') AS images
        FROM places AS p
        LEFT JOIN images AS i ON i.ref_id = p.id and type = 'place'
        LEFT JOIN images AS s ON s.id = p.image_id
        WHERE p.place_name ilike '%' || $1 || '%'
        GROUP BY p.id, s.image_url        
    `, [place])
    return result.rows;
}

exports.getAllCountries = async function getAllCountries() {
    const result = await db.query(`
        SELECT *, s.image_url AS image
        FROM countries c
        INNER JOIN images AS s ON s.ref_id = c.id
        WHERE s.type = 'country'
        ORDER BY s.id
    `);
    return result.rows;
};