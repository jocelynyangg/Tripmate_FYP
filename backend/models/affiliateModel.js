const db = require('../config/db.js');

exports.getAllAffiliates = async function getAllAffiliates(user_id) {
    const result = await db.query(`
        SELECT u.name as partner_name, u.username as partner_username, u.profile_photo, u.email as partner_email,
        au.name as agency_name, au.username as agency_username, au.profile_photo as agency_profile_photo, au.email as agency_email,
        p.cover_url as package_cover_url, p.name as package_name, p.destination as package_destination, p.days as package_days, p.nights as package_nights,
        p.price as package_price, p.style as package_style, a.id AS affiliate_id, a.unique_id, a.commission_rate, a.clicks,
        COALESCE(SUM(pc.amount_total), 0) AS commission_earned, 
        COALESCE(SUM(uc.amount_total), 0) AS commission_payable, 
        COALESCE(SUM(pc.amount_creator), 0) AS creator_commission_earned, 
        COALESCE(SUM(uc.amount_creator), 0) AS creator_commission_payable,
        COALESCE(SUM(pc.amount_tripmate), 0) AS tripmate_commission_earned, 
        COALESCE(SUM(uc.amount_tripmate), 0) AS tripmate_commission_payable,
        COALESCE(SUM(pc.amount_creator), 0) + COALESCE(SUM(uc.amount_creator), 0) AS total_creator_earned,
        COALESCE(MAX(uc.booking_value), 0) AS booking_value,
        COALESCE(SUM(pc.booking_value), 0) + COALESCE(SUM(uc.booking_value), 0) AS total_booking_value,
        MAX(c.created_at) AS commission_created_at,
        MAX(b.created_at) AS created_at,
        COUNT(DISTINCT b.id) AS bookings,
        ARRAY_AGG(DISTINCT b.id)
            FILTER (
                WHERE b.id IS NOT NULL
                AND uc.id IS NOT NULL
            )
            AS unpaid_enquiries
        FROM affiliate a 
        INNER JOIN users u on u.id = a.partner_id
        INNER JOIN users au on au.id = a.user_id
        INNER JOIN packages p on p.id = a.package_id
        LEFT JOIN enquiry_packages ep on ep.affiliate_id = a.id
		LEFT JOIN enquiries b on b.id = ep.enquiry_id and b.status = $1
		LEFT JOIN enquiries e on e.id = ep.enquiry_id and e.status <> $1 and e.status <> $5
        LEFT JOIN affiliate_commissions pc on pc.enquiry_id = b.id AND pc.status = $2
        LEFT JOIN affiliate_commissions uc on uc.enquiry_id = b.id AND uc.status = $3
        LEFT JOIN affiliate_commissions c on c.enquiry_id = b.id
        WHERE a.user_id = $4 OR a.partner_id = $4
        GROUP BY u.id, au.id, p.id, a.id
        ORDER BY a.id
    `, ["booked", "paid", "unpaid", user_id, "closed"]);

    return result.rows
}

exports.getTopBookingPackage = async function getTopBookingPackage(user_id) {
    const result = await db.query(`
        SELECT p.*,
        COUNT(DISTINCT e.id) AS bookings,
        COALESCE(SUM(c.booking_value), 0) AS total_booking_value,
        COALESCE(SUM(pc.amount_total), 0) AS commission_earned, 
        COALESCE(SUM(pc.amount_creator), 0) AS creator_commission_earned, 
        COALESCE(SUM(uc.amount_total), 0) AS commission_payable,
        COALESCE(SUM(uc.amount_creator), 0) AS creator_commission_payable
        from affiliate a
        LEFT JOIN enquiry_packages ep ON ep.affiliate_id = a.id
        INNER JOIN enquiries e ON e.id = ep.enquiry_id AND e.status = $1
        INNER JOIN packages p ON ep.package_id = p.id
        LEFT JOIN affiliate_commissions c on c.affiliate_id = a.id AND c.enquiry_id = e.id
        LEFT JOIN affiliate_commissions pc on pc.enquiry_id = e.id AND pc.status = $3
        LEFT JOIN affiliate_commissions uc on uc.enquiry_id = e.id AND uc.status = $4
        WHERE a.user_id = $2 OR a.partner_id = $2
        GROUP BY p.id
        ORDER BY total_booking_value DESC
        LIMIT 1
    `, ["booked", user_id, "paid", "unpaid"]);

    return result.rows;
}


exports.getBookedAffiliates = async function getBookedAffiliates(user_id, affiliate_id) {
    const result = await db.query(`
        SELECT e.*, 
        c.booking_value AS total_booking_value,
        a.commission_rate,
        c.amount_creator AS total_creator_commission,
        c.amount_total AS total_commission
        FROM affiliate a 
        INNER JOIN enquiry_packages ep on ep.affiliate_id = a.id
		INNER JOIN enquiries e on e.id = ep.enquiry_id and e.status = $1
        LEFT JOIN affiliate_commissions c on c.affiliate_id = a.id AND c.enquiry_id = e.id
        WHERE (a.user_id = $2 OR a.partner_id = $2) AND ep.affiliate_id = $3
    `, ["booked", user_id, affiliate_id]);

    return result.rows
}

// exports.getEnquiriesBookedAffiliates = async function getEnquiriesBookedAffiliates(user_id, affiliate_id) {
//     const result = await db.query(`
//         SELECT e.*
//         FROM affiliate a 
//         INNER JOIN enquiry_packages ep on ep.affiliate_id = a.id
// 		INNER JOIN enquiries e on e.id = ep.enquiry_id
//         WHERE a.user_id = $1 AND ep.affiliate_id = $2 AND e.status = $3
//     `, [user_id, affiliate_id, "booked"]);

//     return result.rows
// }

exports.getAffiliateMetrics = async function getAffiliateMetrics(user_id) {
    const result = await db.query(`
        SELECT 
        count(DISTINCT a.id) AS affiliate_count,
        COALESCE(SUM(a.clicks), 0) AS total_clicks,
        COUNT(DISTINCT b.id) AS bookings_count,
        COALESCE(SUM(c.booking_value), 0) AS total_booking_value,
        COALESCE(SUM(p.amount_total), 0) AS paid_commission,
        COALESCE(SUM(p.amount_creator), 0) AS creator_paid_commission,
        COALESCE(SUM(u.amount_total), 0) AS commission_payable,
        COALESCE(SUM(u.amount_creator), 0) AS creator_commission_payable,
        MAX(p.paid_at) AS last_paid_date,
        MAX(u.created_at + INTERVAL '1 month') AS latest_unpaid_due_date
        FROM affiliate a
        LEFT JOIN enquiry_packages ep ON ep.affiliate_id = a.id
        LEFT JOIN enquiries b ON b.id = ep.enquiry_id and b.status = $1
        LEFT JOIN affiliate_commissions c ON c.affiliate_id = a.id AND ep.enquiry_id = c.enquiry_id
        LEFT JOIN affiliate_commissions p ON p.affiliate_id = a.id AND ep.enquiry_id = p.enquiry_id AND p.status = $2
        LEFT JOIN affiliate_commissions u on u.affiliate_id = a.id AND ep.enquiry_id = u.enquiry_id AND u.status = $3
        WHERE a.user_id = $4 OR a.partner_id = $4
    `, ["booked", "paid", "unpaid", user_id]);

    return result.rows[0];
}

exports.createAffiliate = async function createAffiliate(user_id, unique_id, formData) {
    const { package_id, partner_id, commission_rate } = formData;

    const result = await db.query(`
        INSERT INTO affiliate (unique_id, package_id, user_id, partner_id, commission_rate)    
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
    `, [unique_id, package_id, user_id, partner_id, commission_rate]);

    return result.rows[0].id;
};

exports.getPackage = async function getPackage(unique_id) {
    const result = await db.query(`
        SELECT * from affiliate
        WHERE unique_id = $1
    `, [unique_id]);

    return result.rows[0];
}

exports.getAffiliateById = async function getAffiliateById(affiliate_id, enquiry_id) {
    const result = await db.query(`
        SELECT a.*, u.name as creator_name, e.final_total_price
        from affiliate a
        INNER JOIN users u on u.id = partner_id
        INNER JOIN enquiries e on e.id = $2
        WHERE a.id = $1    
    `, [affiliate_id, enquiry_id]);

    return result.rows[0];
}

exports.getAffiliateIdByUniqueId = async function getAffiliateIdByUniqueId(package_id, unique_id) {
    const result = await db.query(`
        SELECT id FROM affiliate 
        WHERE package_id = $1 AND unique_id = $2 
    `, [package_id, unique_id]);

    return result.rows[0]?.id || null;
}

exports.getAgencyCommission = async function getAgencyCommission(user_id) {
    // SELECT c.*, a.id AS affiliate_id, a.commission_rate, a.unique_id,
    //     c.created_at + INTERVAL '1 month' AS payment_due,
    //     ARRAY_AGG(DISTINCT b.id)
    //         FILTER (
    //             WHERE b.id IS NOT NULL
    //             AND uc.id IS NOT NULL
    //         )
    //         AS unpaid_enquiries
    //     FROM affiliate_commissions c
    //     INNER JOIN affiliate a ON a.id = c.affiliate_id
	// 	LEFT JOIN enquiries b on b.id = ep.enquiry_id and b.status = $2
    //     LEFT JOIN affiliate_commissions uc on uc.enquiry_id = b.id AND uc.status = $3
    //     WHERE a.user_id = $1 OR a.partner_id = $1
    //     ORDER BY c.created_at
    const result = await db.query(`
        SELECT c.*, 
            a.id AS affiliate_id, 
            a.commission_rate, 
            a.unique_id,
            c.created_at + INTERVAL '1 month' AS payment_due,
            ARRAY_AGG(DISTINCT b.id)
                FILTER (
                    WHERE b.id IS NOT NULL
                    AND uc.id IS NOT NULL
                ) AS unpaid_enquiries
        FROM affiliate_commissions c
        INNER JOIN affiliate a ON a.id = c.affiliate_id
        LEFT JOIN enquiries b ON b.id = c.enquiry_id AND b.status = $2
        LEFT JOIN affiliate_commissions uc  ON uc.enquiry_id = b.id  AND uc.status = $3
        WHERE a.user_id = $1 OR a.partner_id = $1
        GROUP BY  c.id, a.id
        ORDER BY c.created_at
    `, [user_id,"booked","unpaid"]);

    return result.rows;
}

exports.getCreatorEarning = async function getCreatorEarning(user_id) {
    const result = await db.query(`
        SELECT COALESCE(SUM(amount_creator),0) as amount_creator
        FROM affiliate_commissions c
        inner join affiliate a on a.id = c.affiliate_id and c.status = $1
        WHERE partner_id = $2
    `, ["paid", user_id]);

    return result.rows[0];
}

exports.getCreatorWithdrawal = async function getCreatorWithdrawal(user_id) {
    const result = await db.query(`
        SELECT COALESCE(SUM(amount),0) as amount
        FROM affiliate_withdrawals
        WHERE partner_id = $1
    `, [user_id]);

    return result.rows[0];
}

exports.getLastWithdrawal = async function getCreatorWithdrawal(user_id) {
    const result = await db.query(`
        SELECT amount, created_at, account_number
        FROM affiliate_withdrawals
        WHERE partner_id = $1
        ORDER BY created_at DESC
        LIMIT 1
    `, [user_id]);

    return result.rows[0];
}

exports.getTransactions = async function getTransactions(user_id) {
    const result = await db.query(`
        SELECT 
            c.id, a.partner_id, c.amount_creator as amount, 'commission' as transaction_type, 
            created_at, '' as account_number
        FROM affiliate_commissions c
        INNER JOIN affiliate a on a.id = c.affiliate_id
        WHERE c.status = $1 and partner_id = $2

        UNION ALL 
        SELECT 
            id, partner_id, amount, 'withdrawal' as transaction_type,
            created_at, account_number
        FROM affiliate_withdrawals
        WHERE partner_id = $2
        order by created_at desc
    `, ["paid", user_id]);

    return result.rows;
}

exports.createWithdrawal = async function createWithdrawal(user_id, paymentDetails) {
    const { amount, account_number } = paymentDetails;
    const result = await db.query(`
        INSERT INTO affiliate_withdrawals (partner_id, amount, account_number)    
        VALUES ($1, $2, $3)
        RETURNING id
    `, [user_id, amount, account_number]);

    return result.rows[0].id;
}

exports.createCommission = async function createCommission(commission) {
    const { affiliate_id, enquiry_id, amount_total, amount_creator, amount_tripmate, booking_value } = commission;

    const result = await db.query(`
        INSERT INTO affiliate_commissions (affiliate_id, enquiry_id, amount_total, amount_creator, amount_tripmate, booking_value)    
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
    `, [affiliate_id, enquiry_id, amount_total, amount_creator, amount_tripmate, booking_value]);

    return result.rows[0].id;
}

exports.updateCommission = async function updateCommission(affiliate_id, enquiry_ids) {
    await db.query(`
        UPDATE affiliate_commissions
        SET status = $1, paid_at = NOW()
        WHERE affiliate_id = $2 and enquiry_id = ANY($3)   
    `, ["paid", affiliate_id, enquiry_ids]);

    return true;
}

