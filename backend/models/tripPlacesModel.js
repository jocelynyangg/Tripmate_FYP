const db = require("../config/db");

exports.getTripPlaces = async function getTripPlaces(trip_id, type) {
    const result = await db.query(`
        SELECT * FROM trip_places
        WHERE trip_id = $1 AND type = $2
        ORDER BY place_order
    `, [trip_id, type])
    return result.rows;
};

exports.createPlaces = async function createPlaces(trip_id, place) {
    await db.query(`
        INSERT INTO trip_places (trip_id, place_order, place_id, place_name, address, overview, longitude, latitude, image, type)    
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [trip_id, place.place_order, place.place_id, place.place_name, place.address, place.overview, place.longitude, place.latitude, place.image, "place"]);

    return true;
};

exports.createItineraries = async function createItineraries(trip_id, dateKey, place) {
    await db.query(`
        INSERT INTO trip_places (trip_id, place_order, place_id, place_name, address, overview, longitude, latitude, image, type, date)    
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `, [trip_id, place.place_order, place.place_id, place.place_name, place.address, place.overview, place.longitude, place.latitude, place.image, "itinerary", dateKey]);

    return true;
};

exports.deleteTripPlaces = async function deleteTripPlaces(id) {
    await db.query(`
        DELETE FROM trip_places
        WHERE id = $1
    `, [id]);

    return true;
}