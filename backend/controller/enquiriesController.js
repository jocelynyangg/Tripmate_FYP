const { getAffiliateIdByUniqueId } = require("../models/affiliateModel");
const enquiryModel = require("../models/enquiriesModel");

/* CREATE */
exports.createEnquiry = async (req, res) => {
  try {
    const enquiryId = await enquiryModel.insertEnquiry(req.body.traveller);
    for (const pkg of req.body.packages) {
      const affiliate_id = await getAffiliateIdByUniqueId(pkg.package_id, pkg.affiliate_unique_id);
      await enquiryModel.insertEnquiryPackage(enquiryId, pkg.package_id, affiliate_id);
    }
    res.status(201).json({ success: true, enquiryId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create enquiry" });
  }
};

/* DASHBOARD */
exports.getAgencyEnquiries = async (req, res) => {
  try {
    const result = await enquiryModel.getAgencyEnquiries(
      req.user.id,
      req.query.status
    );
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "Failed to load enquiries" });
  }
};

exports.getAgencyStats = async (req, res) => {
  try {
    res.json(await enquiryModel.getAgencyStats(req.user.id));
  } catch {
    res.status(500).json({ error: "Failed to load enquiry stats" });
  }
};

/* STATUS UPDATE */
exports.updateStatus = async (req, res) => {
  const { id } = req.params;
  const { status, closed_reason, closed_note } = req.body;
  const agencyId = req.user.id;

  const ALLOWED = ["new","contacted","interested","booked","closed","cancelled"];
  if (!ALLOWED.includes(status))
    return res.status(400).json({ error: "Invalid enquiry status" });

  if (["closed","cancelled"].includes(status) && !closed_reason)
    return res.status(400).json({ error: "A reason is required" });

  /* FINAL PRICE CALCULATION */
  let finalPricePerPax = null;
  let finalTotalPrice = null;

  if (status === "booked") {
    const { rows } = await enquiryModel.query(
      `
      SELECT
        ep.quoted_price,
        p.price AS base_price,
        e.adults,
        e.children,
        e.infants
      FROM enquiries e
      JOIN enquiry_packages ep ON ep.enquiry_id = e.id
      JOIN packages p ON p.id = ep.package_id
      WHERE e.id = $1
        AND ep.is_winning = true
        AND p.agency_id = $2
      `,
      [id, agencyId]
    );

    if (rows.length !== 1) {
      return res.status(400).json({
        error: "Exactly one winning package must be selected before booking"
      });
    }

    const row = rows[0];

    finalPricePerPax =
      row.quoted_price != null
        ? Number(row.quoted_price)
        : Number(row.base_price);

    if (!Number.isFinite(finalPricePerPax)) {
      return res.status(400).json({
        error: "Final price is missing"
      });
    }

    const pax =
      Number(row.adults || 0) +
      Number(row.children || 0) +
      Number(row.infants || 0);

    finalTotalPrice = finalPricePerPax * pax;
  }

  /* UPDATE ENQUIRY */
  await enquiryModel.query(
    `
    UPDATE enquiries e
    SET
      status = $1::text,

      final_price_per_pax = CASE
        WHEN $1::text = 'booked' THEN $6
        ELSE final_price_per_pax
      END,

      final_total_price = CASE
        WHEN $1::text = 'booked' THEN $7
        ELSE final_total_price
      END,

      closed_reason = CASE
        WHEN $1::text IN ('closed','cancelled') THEN $2::text
        ELSE NULL
      END,

      closed_note = CASE
        WHEN $1::text IN ('closed','cancelled') THEN $3::text
        ELSE NULL
      END,

      updated_at = CURRENT_TIMESTAMP
    FROM enquiry_packages ep
    JOIN packages p ON p.id = ep.package_id
    WHERE e.id = $4
      AND ep.enquiry_id = e.id
      AND p.agency_id = $5
    `,
    [
      status,
      closed_reason || null,
      closed_note || null,
      id,
      agencyId,
      finalPricePerPax,
      finalTotalPrice
    ]
  );

  res.json({ success: true });
};


/* QUOTE */
exports.quotePackage = async (req, res) => {
  const { id, packageId } = req.params;
  const { quoted_price } = req.body;
  const agencyId = req.user.id;

  await enquiryModel.query(
    `
    UPDATE enquiry_packages ep
    SET quoted_price = $1
    FROM packages p
    WHERE ep.enquiry_id = $2
      AND ep.package_id = $3
      AND p.id = ep.package_id
      AND p.agency_id = $4
    `,
    [quoted_price, id, packageId, agencyId]
  );

  res.json({ success: true });
};



/* SELECT WINNER */
exports.selectPackage = async (req, res) => {
  const { id } = req.params;
  const { package_id } = req.body;
  const agencyId = req.user.id;

  await enquiryModel.query(
    `
    UPDATE enquiry_packages ep
    SET is_winning = false
    FROM packages p
    WHERE ep.enquiry_id = $1 AND p.id = ep.package_id AND p.agency_id = $2
    `,
    [id, agencyId]
  );

  await enquiryModel.query(
    `
    UPDATE enquiry_packages ep
    SET is_winning = true
    FROM packages p
    WHERE ep.enquiry_id = $1 AND ep.package_id = $2
      AND p.id = ep.package_id AND p.agency_id = $3
    `,
    [id, package_id, agencyId]
  );

  res.json({ success: true });
};

/* GET SINGLE */
exports.getSingleEnquiry = async (req, res) => {
  try {
    res.json({
      enquiry: await enquiryModel.getSingleEnquiry(req.params.id, req.user.id)
    });
  } catch {
    res.status(500).json({ error: "Failed to load enquiry" });
  }
};

/* UNDO */
exports.undo = async (req, res) => {
  const { rows } = await enquiryModel.query(
    `
    SELECT e.status
    FROM enquiries e
    JOIN enquiry_packages ep ON ep.enquiry_id = e.id
    JOIN packages p ON p.id = ep.package_id
    WHERE e.id = $1 AND p.agency_id = $2
    `,
    [req.params.id, req.user.id]
  );

  const current = rows[0]?.status;
  const map = {
    interested: "contacted",
    closed: "contacted",
    cancelled: "booked"
  };

  if (!map[current])
    return res.status(400).json({ error: "This status cannot be undone" });

  await enquiryModel.query(
    `UPDATE enquiries SET status=$1, closed_reason=NULL, closed_note=NULL WHERE id=$2`,
    [map[current], req.params.id]
  );

  res.json({ success: true, status: map[current] });
};
