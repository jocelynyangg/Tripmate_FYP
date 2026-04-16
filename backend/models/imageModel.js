const db = require('../config/db.js');

exports.getAllImages = async function getAllImages() {
    const result = await db.query("SELECT * FROM images");
    return result.rows;
};

exports.getPlaceImage = async function getPlaceImage(place_id) {
    const result = await db.query("SELECT * FROM images WHERE place_id = $1 AND type = 'place'", [place_id]);
    return result.rows[0];
};

exports.getPlacesImages = async function getPlacesImages(place_id) {
    const result = await db.query("SELECT * FROM images WHERE place_id = $1 AND type = 'place'", [place_id]);
    return result.rows;
};

exports.getExploreCountriesImages = async function getExploreCountriesImages() {
    const result = await db.query(`
        SELECT i.*, c.country_name 
        FROM images i
        INNER JOIN countries c on c.id = i.ref_id
        WHERE i.type = 'country'
    `);
    return result.rows;
};