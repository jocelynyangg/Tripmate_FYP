const db = require('../config/db');

exports.getAllPackages = async function getAllPackages(user_id) {
    const result = await db.query(`
        SELECT
            p.id,
            p.name,
            p.style,
            p.destination,
            p.price,
            p.pricing_note,
            p.days,
            p.nights,
            p.status,
            p.cover_url,
            p.tour_description,
            p.terms_content,
            p.itinerary,
            p.created_at,
            p.updated_at,
            COALESCE(
                json_agg(
                json_build_object(
                    'url', m.media_url,
                    'type', m.media_type,
                    'order', m.media_order
                )
                ORDER BY m.media_order
                ) FILTER (WHERE m.id IS NOT NULL),
                '[]'
            ) AS media
            FROM packages p
            LEFT JOIN package_media m ON p.id = m.package_id
            WHERE p.agency_id = $1
            GROUP BY
            p.id,
            p.name,
            p.style,
            p.destination,
            p.price,
            p.pricing_note,
            p.days,
            p.nights,
            p.status,
            p.cover_url,
            p.tour_description,
            p.terms_content,
            p.itinerary,
            p.created_at,
            p.updated_at
            ORDER BY p.created_at DESC;
    `, [user_id]);

    return result;
}

exports.getPackageById = async function getPackageById(id, user_id) {
    const result = await db.query(`
        SELECT
            p.id,
            p.name,
            p.style,
            p.destination,
            p.price,
            p.pricing_note,
            p.days,
            p.nights,
            p.status,
            p.cover_url,
            p.tour_description,
            p.terms_content,
            p.itinerary,
            p.created_at,
            p.updated_at,
            COALESCE(
                json_agg(
                json_build_object(
                    'url', m.media_url,
                    'type', m.media_type,
                    'order', m.media_order
                )
                ORDER BY m.media_order
                ) FILTER (WHERE m.id IS NOT NULL),
                '[]'
            ) AS media
        FROM packages p
        LEFT JOIN package_media m ON p.id = m.package_id
        WHERE p.id = $1 AND p.agency_id = $2
        GROUP BY
        p.id,
        p.name,
        p.style,
        p.destination,
        p.price,
        p.pricing_note,
        p.days,
        p.nights,
        p.status,
        p.cover_url,
        p.tour_description,
        p.terms_content,
        p.itinerary,
        p.created_at,
        p.updated_at
    `, [id, user_id]);

    return result;
}

exports.findPackage = async function findPackage(id, user_id) {
    const result = await db.query(`
        SELECT cover_url, cover_public_id FROM packages
        WHERE id = $1 AND agency_id = $2
    `, [id, user_id]);

    return result.rows[0];
}

exports.checkOwnership = async function checkOwnership(id, user_id) {
    const result = await db.query(`
        SELECT id
        FROM packages
        WHERE id = $1
        AND agency_id = $2
    `, [id, user_id]);

    return result;
}

exports.getDraftPackages = async function getDraftPackages(id, user_id) {
    const result = await db.query(`
        SELECT *
        FROM packages
        WHERE id = $1
        AND agency_id = $2
        AND status = 'draft'
    `, [id, user_id]);

    return result;
}

exports.getPublicPackage = async function getPublicPackage(id) {
    const result = await db.query(`
        SELECT
        p.id,
        p.name,
        p.style,
        p.destination,
        p.price,
        p.pricing_note,
        p.days,
        p.nights,
        p.status,
        p.cover_url,
        p.tour_description,
        p.terms_content,
        p.itinerary,
        p.created_at,

        a.id as affiliate_id,

        json_build_object(
            'id', u.id,
            'name', u.name,
            'avatar_url', u.profile_photo
        ) AS agency,

        COALESCE(
            json_agg(
            json_build_object(
                'url', m.media_url,
                'type', m.media_type,
                'order', m.media_order
            )
            ORDER BY m.media_order
            ) FILTER (WHERE m.id IS NOT NULL),
            '[]'
        ) AS media

        FROM packages p
        JOIN users u ON p.agency_id = u.id
        LEFT JOIN package_media m ON p.id = m.package_id
        LEFT JOIN affiliate a on p.id = a.package_id
        WHERE p.id = $1
        AND p.status = 'listed'
        GROUP BY
        p.id,
        u.id,
        a.id
    `, [id]);

    return result;
}

exports.getAllPublicPackages = async function getAllPublicPackages() {
    const result = await db.query(`
        SELECT
            p.id,
            p.name,
            p.style,
            p.destination,
            p.price,
            p.pricing_note,
            p.days,
            p.nights,
            p.cover_url,

            json_build_object(
                'id', u.id,
                'name', u.name,
                'avatar_url', u.profile_photo
            ) AS agency

        FROM packages p
        JOIN users u ON p.agency_id = u.id
        WHERE p.status = 'listed'
        ORDER BY p.created_at DESC
    `);

    return result;
}

exports.updatePackageStatus = async function updatePackageStatus(id, user_id, status) {
    const result = await db.query(`
        UPDATE packages
        SET status = $1, updated_at = NOW()
        WHERE id = $2 AND agency_id = $3
        RETURNING *
    `, [status, id, user_id]);

    return result;
}

exports.updateVisibility = async function updateVisibility(id, user_id, status) {
    const result = await db.query(`
        UPDATE packages
        SET status = $1, updated_at = NOW()
        WHERE id = $2 AND status != 'draft' AND agency_id = $3
        RETURNING *
    `, [status, id, user_id]);

    return result;
}

exports.createPackage = async function createPackage(packageDetails) {
    const {
        name,
        style,
        destination,
        price,
        pricing_note,
        days,
        yeaterday,
        parsedTourDescription,
        parsedTermsContent,
        cleanItinerary,
        coverFilePath,
        coverFileFilename,
        userId
    } = packageDetails;

    const result = await db.query(
        `
          INSERT INTO packages
          (
            name,
            style,
            destination,
            price,
            pricing_note,
            days,
            nights,
            tour_description,
            terms_content,
            itinerary,
            cover_url,
            cover_public_id,
            status,
            agency_id
          )
          VALUES (
            $1,$2,$3,$4,$5,$6,$7,
            $8::jsonb,
            $9::jsonb,
            $10::jsonb,
            $11,$12,
            'draft',
            $13
          )
          RETURNING *
          `,
        [
            name,
            style,
            destination,
            price,
            pricing_note,
            days,
            yeaterday,
            parsedTourDescription,
            parsedTermsContent,
            cleanItinerary,
            coverFilePath,
            coverFileFilename,
            userId
        ]
    );

    return result.rows[0];
}

exports.updatePackage = async function updatePackage(packageDetails) {
    const {
        name,
        style,
        destination,
        price,
        pricing_note,
        days,
        yeaterday,
        parsedTourDescription,
        parsedTermsContent,
        cleanItinerary,
        newCoverUrl,
        newCoverPublicId,
        id,
        userId
    } = packageDetails;

    const result = await db.query(
        `
        UPDATE packages
        SET
            name = $1,
            style = $2,
            destination = $3,
            price = $4,
            pricing_note = $5,
            days = $6,
            nights = $7,
            tour_description = $8::jsonb,
            terms_content = $9::jsonb,
            itinerary = $10::jsonb,
            cover_url = $11,
            cover_public_id = $12,
            updated_at = NOW()
        WHERE id = $13 AND agency_id = $14
        RETURNING *
    `, [
        name,
        style,
        destination,
        price || null,
        pricing_note || null,
        days,
        yeaterday,
        parsedTourDescription,
        parsedTermsContent,
        cleanItinerary,
        newCoverUrl,
        newCoverPublicId,
        id,
        userId
    ]);

    return result.rows[0];
}

exports.deletePackage = async function deletePackage(id) {
    await db.query(`
        DELETE FROM packages WHERE id = $1
    `, [id]);

    return true;
}

exports.createPackageMedia = async function createPackageMedia(id, url, type, order) {
    await db.query(
        `
          INSERT INTO package_media
          (package_id, media_url, media_type, media_order)
          VALUES ($1,$2,$3,$4)
          `,
        [id, url, type, order]
    );

    return true;
}

exports.deleteMediaByPackageId = async function deleteMediaByPackageId(id) {
    await db.query(`
        DELETE FROM package_media WHERE package_id = $1
    `, [id]);

    return true;
}

exports.getListedPackages = async function getListedPackages(user_id) {
    const result = await db.query(`
        SELECT * from packages WHERE status = 'listed' and agency_id = $1
    `, [user_id]);

    return result;
}
