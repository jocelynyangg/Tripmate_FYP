const db = require("../config/db");

/* CREATE ENQUIRY */
exports.insertEnquiry = async (traveller) => {
    const { rows } = await db.query(
        `
    INSERT INTO enquiries
    (
      first_name, last_name, email, phone,
      departure_date, arrival_date,
      adults, children, infants,
      message, status
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'new')
    RETURNING id
    `,
        [
            traveller.firstName,
            traveller.lastName,
            traveller.email,
            traveller.phone,
            traveller.departureDate || null,
            traveller.arrivalDate || null,
            Number(traveller.adults || 0),
            Number(traveller.children || 0),
            Number(traveller.infants || 0),
            traveller.message || null
        ]
    );

    return rows[0].id;
};

exports.insertEnquiryPackage = async (enquiryId, packageId, affiliateId) => {
    await db.query(
        `INSERT INTO enquiry_packages (enquiry_id, package_id, affiliate_id) VALUES ($1,$2,$3)`,
        [enquiryId, packageId, affiliateId]
    );
};

/* FETCH */
exports.getAgencyEnquiries = async (agencyId, status) => {
    return db.query(
        `
    SELECT
      e.id AS enquiry_id,
      e.first_name, e.last_name, e.email, e.phone,
      e.departure_date, e.arrival_date,
      e.adults, e.children, e.infants,
      e.message, e.status, e.closed_reason, e.closed_note,
      t.id AS trip_id,
      ep.package_id, ep.quoted_price, ep.is_winning,
      p.name AS package_name,p.style, p.price AS base_price
    FROM enquiries e
    JOIN enquiry_packages ep ON ep.enquiry_id = e.id
    JOIN packages p ON p.id = ep.package_id
    LEFT JOIN trip t ON t.enquiry_id = e.id
    WHERE p.agency_id = $1
    ${status ? "AND e.status = $2" : ""}
    ORDER BY e.created_at DESC
    `,
        status ? [agencyId, status] : [agencyId]
    );
};

exports.getAgencyStats = async (agencyId) => {
    const { rows } = await db.query(
        `
    SELECT
      COUNT(DISTINCT e.id) FILTER (WHERE e.status='new') AS new,
      COUNT(DISTINCT e.id) FILTER (WHERE e.status='contacted') AS contacted,
      COUNT(DISTINCT e.id) FILTER (WHERE e.status='interested') AS interested,
      COUNT(DISTINCT e.id) FILTER (WHERE e.status='booked') AS booked,
      COUNT(DISTINCT e.id) FILTER (WHERE e.status='closed') AS closed,
      COUNT(DISTINCT e.id) FILTER (WHERE e.status='cancelled') AS cancelled
    FROM enquiries e
    JOIN enquiry_packages ep ON ep.enquiry_id = e.id
    JOIN packages p ON p.id = ep.package_id
    WHERE p.agency_id = $1
    `,
        [agencyId]
    );
    return rows[0];
};

exports.getSingleEnquiry = async (enquiryId, agencyId) => {
    const { rows } = await db.query(
    `
        SELECT
        e.trip_id, e.id AS enquiry_id,
        e.first_name, e.last_name, e.email, e.phone,
        e.departure_date, e.arrival_date,
        e.adults, e.children, e.infants,
        e.message, e.status, e.closed_reason, e.closed_note,
        ep.package_id, ep.quoted_price, ep.is_winning,
        p.name AS package_name, p.style, p.price AS base_price,
        p.cover_url, p.destination, p.days, p.nights,
        a.id AS affiliate_id, a.partner_id, u.name AS partner_name,
        u.username AS partner_username, u.email AS partner_email,
        u.profile_photo AS partner_profile_photo, ac.status as payment_status,
        p.pricing_note
        FROM enquiries e
        JOIN enquiry_packages ep ON ep.enquiry_id = e.id
        JOIN packages p ON p.id = ep.package_id
        LEFT JOIN affiliate a ON ep.affiliate_id = a.id
        LEFT JOIN affiliate_commissions ac ON e.id = ac.enquiry_id
        LEFT JOIN users u ON u.id = a.partner_id
        WHERE e.id = $1 AND p.agency_id = $2
    `,
        [enquiryId, agencyId]
    );

    return rows;
};

exports.query = async (sql, params) => db.query(sql, params);
