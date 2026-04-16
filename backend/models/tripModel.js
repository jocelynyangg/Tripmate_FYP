const db = require("../config/db");
const CLOUD_NAME = process.env.REACT_APP_CLOUD_NAME || 'dfhovizgn';
const IMG_BASE = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/`;
const VID_BASE = `https://res.cloudinary.com/${CLOUD_NAME}/video/upload/`;

exports.getTrip = async function getTrip(trip_id) {
    const result = await db.query(`
        SELECT 
            t.*,
            (
                SELECT json_agg(
                    json_build_object(
                        'place_id', tp.place_id,
                        'place_name', tp.place_name,
                        'place_order', tp.place_order,
                        'address', tp.address,
                        'overview', tp.overview,
                        'latitude', tp.latitude,
                        'longitude', tp.longitude,
                        'image', tp.image                  
                    ) ORDER BY tp.place_order
                )
                FROM trip_places tp
                WHERE tp.trip_id = t.id
                AND tp.type = 'place'
            ) AS places,
            (
                SELECT jsonb_object_agg(date_key, places_array) AS itineraries
                FROM (
                    SELECT 
                        d::text AS date_key,
                        COALESCE(
                            (
                                SELECT json_agg(
                                    json_build_object(
                                        'place_order', i.place_order,
                                        'place_id', i.place_id,
                                        'place_name', i.place_name,
                                        'address', i.address,
                                        'longitude', i.longitude,
                                        'latitude', i.latitude,
                                        'overview', i.overview,
                                        'image', i.image
                                    ) ORDER BY i.place_order
                                )
                                FROM trip_places i
                                WHERE i.trip_id = t.id
                                AND i.type = 'itinerary'
                                AND i.date = d
                            ),
                            '[]'::json
                        ) AS places_array
                    FROM (
                        SELECT DISTINCT date
                        FROM trip_places
                        WHERE trip_id = t.id
                        AND date IS NOT NULL 
                        ORDER BY date
                    ) AS dates(d)
                ) AS itineraries
            )
        FROM trip t
        WHERE t.id = $1    
    `, [trip_id]);

    return result.rows[0];
}

exports.getUserTrips = async function getUserTrips(user_id) {
    const result = await db.query(`
        SELECT t.*,
        (
            SELECT json_agg(
                json_build_object(
                    'place_id', tp.place_id,
                    'place_name', tp.place_name,
                    'latitude', tp.latitude,
                    'longitude', tp.longitude,
                    'date', tp.date,
                    'place_order', tp.place_order,
                    'media', (
                        SELECT json_agg(
                            json_build_object(
                                'media_id', m.media_id,
                                'url', CASE 
                                    WHEN m.url LIKE 'http%' THEN m.url 
                                    WHEN m.url ~* '\\.(mp4|webm|ogg|mov)$' THEN '${VID_BASE}' || m.url 
                                    ELSE '${IMG_BASE}' || m.url 
                                END
                            )
                        )
                        FROM multimedia m
                        WHERE m.place_id = tp.place_id 
                        AND m.trip_id = t.id
                    )
                ) 
                /* UPDATED ORDER BY: Sort by Date first, then Order */
                ORDER BY tp.date ASC, tp.place_order ASC 
            )
            FROM trip_places tp
            WHERE tp.trip_id = t.id
            AND tp.type = 'itinerary' 
        ) AS timeline
        FROM trip t
        WHERE user_id = $1 and del_status = $2
        ORDER BY start_date
    `, [user_id, 0]);

    return result.rows;
}

/*
exports.createTrip = async function createTrip(user_id, trip) {
    const { destination, title, notes, start_date, end_date, image } = trip;
    
    const result = await db.query(`
        INSERT INTO trip (destination, title, notes, start_date, end_date, user_id, is_template, image)    
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id
    `, [destination, title, notes, start_date, end_date, user_id, 0, image]);

    return result.rows[0].id;
};
*/

exports.createTrip = async function createTrip(user_id, trip, enquiry_id = null, package_id = null) {
    const { destination, title, notes, start_date, end_date, is_template } = trip;

    try {
        await db.query("BEGIN");
        const allCountries = await exports.getCountries();
        const countrySet = new Set(
            allCountries.map(c => c.country_name.toLowerCase())
        );
        const formattedDestination = destination.toLowerCase().replace(/\s+/g, '');
        const image = countrySet.has((destination).toLowerCase())
            ? `/images/${formattedDestination}.jpg`
            : `/images/others.jpg`;

        const result = await db.query(
            `
            INSERT INTO trip (
              destination,
              title,
              notes,
              start_date,
              end_date,
              user_id,
              is_template,
              enquiry_id,
              package_id,
              status,
              image
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft',$10)
            RETURNING id
            `,
            [
                destination,
                title,
                notes,
                start_date,
                end_date,
                user_id,
                is_template ?? 0,
                enquiry_id,
                package_id,
                image
            ]
        );

        const tripId = result.rows[0].id;

        if (enquiry_id) {
            await db.query(
                `
                UPDATE enquiries
                SET status = 'booked',
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $1
                `,
                [enquiry_id]
            );
        }

        await db.query("COMMIT");

        return tripId;
    } catch (err) {
        await db.query("ROLLBACK");
        throw err;
    }
};



exports.updateTrip = async function updateTrip(trip_id, trip) {
    const { title, notes, start_date, end_date, is_template } = trip;

    await db.query(`
        UPDATE trip 
        SET title = $1, notes = $2, start_date = $3, end_date = $4, is_template = $5
        WHERE id = $6
    `, [title, notes, start_date, end_date, is_template, trip_id]);

    return true;
};


exports.createTripFromEnquiry = async function (enquiryId, userId) {
    const { rows } = await db.query(
        `
    SELECT e.*, ep.package_id, ep.quoted_price, p.destination, p.name
    FROM enquiries e
    JOIN enquiry_packages ep ON ep.enquiry_id = e.id AND ep.is_winning = true
    JOIN packages p ON p.id = ep.package_id
    WHERE e.id = $1
      AND e.status = 'booked'
    `,
        [enquiryId]
    );

    if (!rows.length) {
        throw new Error("Enquiry must be booked and have a winning package");
    }

    const enquiry = rows[0];

    const allCountries = await exports.getCountries();
    const countrySet = new Set(
        allCountries.map(c => c.country_name.toLowerCase())
    );
    const formattedDestination = enquiry.destination.toLowerCase().replace(/\s+/g, '');
    const image = countrySet.has((enquiry.destination).toLowerCase())
        ? `/images/${formattedDestination}.jpg`
        : `/images/others.jpg`;

    const result = await db.query(
        `
    INSERT INTO trip (
      title,
      destination,
      start_date,
      end_date,
      user_id,
      enquiry_id,
      package_id,
      status,
      is_template,
      image
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,'draft',B'0',$8)
    RETURNING id
    `,
        [
            `Trip for ${enquiry.first_name} ${enquiry.last_name}`,
            enquiry.destination,
            enquiry.departure_date,
            enquiry.arrival_date,
            userId,
            enquiryId,
            enquiry.package_id,
            image
        ]
    );

    await db.query(
        `UPDATE enquiries SET trip_id = $1 WHERE id = $2`,
        [result.rows[0].id, enquiryId]
    );

    return result.rows[0].id;
};

exports.deleteTrip = async function deleteTrip(trip_id) {
    await db.query(`
        UPDATE trip
        SET del_status = $1, del_date = NOW()
        WHERE id = $2
    `, [1, trip_id]);

    return true;
}

exports.getCountries = async function getCountries() {
    const result = await db.query("SELECT * FROM countries");

    return result.rows;
}
exports.getTripMemories = async function getTripMemories(trip_id) {
    const result = await db.query(`
        SELECT 
            t.id, 
            t.title,
            t.destination,
            t.start_date,
            (
                SELECT json_agg(
                    json_build_object(
                        'place_id', tp.place_id,
                        'place_name', tp.place_name,
                        'latitude', tp.latitude,
                        'longitude', tp.longitude,
                        'date', tp.date,
                        'place_order', tp.place_order,
                        'media', (
                            SELECT json_agg(
                                json_build_object(
                                    'media_id', m.media_id,
                                    'url', CASE 
                                        WHEN m.url LIKE 'http%' THEN m.url 
                                        WHEN m.url ~* '\\.(mp4|webm|ogg|mov)$' THEN '${VID_BASE}' || m.url 
                                        ELSE '${IMG_BASE}' || m.url 
                                    END
                                )
                            )
                            FROM multimedia m
                            WHERE m.place_id = tp.place_id 
                            AND m.trip_id = t.id
                        )
                    ) 
                    /* UPDATED ORDER BY: Sort by Date first, then Order */
                    ORDER BY tp.date ASC, tp.place_order ASC 
                )
                FROM trip_places tp
                WHERE tp.trip_id = t.id
                AND tp.type = 'itinerary' 
            ) AS timeline
        FROM trip t
        WHERE t.id = $1
    `, [trip_id]);

    return result.rows[0];
};
