const express = require("express");
const db = require("../config/db");
const uploadagencymedia = require("../middleware/uploadagencymedia");
const { ensureAuthenticated } = require("../middleware/passport");

const router = express.Router();

/*SAVE / UPDATE DRAFT*/
router.post(
    "/package/draft",
    ensureAuthenticated,
    uploadagencymedia.any(),
    async (req, res) => {
        try {
            const { id, name, style, destination, price, pricing_note, days, tour_description, terms_content, cover_removed } = req.body;
            console.log("REQ BODY:", req.body);
            const files = req.files || [];
            const coverFile = files.find(f => f.fieldname === "cover");
            const coverRemoved = cover_removed === "true";
            const packageMediaFiles = files.filter(f => f.fieldname === "media");

            let parsedTourDescription = null;

            if (tour_description) {
                try {
                    parsedTourDescription = JSON.parse(tour_description);
                } catch (e) {
                    return res.status(400).json({
                        error: "Invalid tour_description format"
                    });
                }
            }
            let itinerary = [];

            if (req.body.itinerary) {
                try {
                    itinerary = JSON.parse(req.body.itinerary);
                } catch (e) {
                    return res.status(400).json({
                        error: "Invalid itinerary format"
                    });
                }
            }

            // MAP ITINERARY MEDIA
            files.forEach(file => {
                const match = file.fieldname.match(/itineraryMedia\[(\d+)\]\[(\d+)\]/);
                if (!match) return;

                const dayIndex = Number(match[1]);
                const mediaIndex = Number(match[2]);

                if (!itinerary[dayIndex]) return;
                if (!itinerary[dayIndex].media) itinerary[dayIndex].media = [];

                itinerary[dayIndex].media[mediaIndex] = {
                    type: file.mimetype.startsWith("video") ? "video" : "image",
                    url: file.path,
                    public_id: file.filename
                };
            });

            // CLEAN ITINERARY FOR DB
            const cleanItinerary = itinerary.map(day => ({
                day: day.day,
                title: day.title,
                subheading: day.subheading,
                description: day.description,
                meals: day.meals,
                media: (day.media || []).map(m => ({
                    type: m.type,
                    url: m.url,
                    public_id: m.public_id
                }))
            }));


            let parsedTermsContent = null;

            if (terms_content) {
                try {
                    parsedTermsContent = JSON.parse(terms_content);
                } catch (e) {
                    return res.status(400).json({
                        error: "Invalid terms_content format"
                    });
                }
            }

            console.log("PARSED tour_description:", parsedTourDescription);

            let pkg;



            /*UPDATE OR CREATE PACKAGE*/
            if (id) {

                // Load existing package FIRST
                const existing = await db.query(
                    `SELECT cover_url, cover_public_id FROM packages
          WHERE id = $1 AND agency_id = $2`,
                    [id, req.user.id]
                );

                if (!existing.rows.length) {
                    return res.status(404).json({ error: "Package not found" });
                }

                pkg = existing.rows[0];

                // DEFAULT: keep existing cover
                let newCoverUrl = pkg.cover_url;
                let newCoverPublicId = pkg.cover_public_id;

                // Replace if new file uploaded
                if (coverFile) {
                    newCoverUrl = coverFile.path;
                    newCoverPublicId = coverFile.filename;
                }

                // Remove only if explicitly requested
                if (coverRemoved && !coverFile) {
                    newCoverUrl = null;
                    newCoverPublicId = null;
                }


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
                        `,
                    [
                        name,
                        style,
                        destination,
                        price || null,
                        pricing_note || null,
                        days,
                        days - 1,
                        JSON.stringify(parsedTourDescription),
                        JSON.stringify(parsedTermsContent),
                        JSON.stringify(cleanItinerary),
                        newCoverUrl,
                        newCoverPublicId,
                        id,
                        req.user.id
                    ]
                );

                pkg = result.rows[0];

                // IMPORTANT: CLEAR ALL OLD MEDIA
                await db.query(
                    `DELETE FROM package_media WHERE package_id = $1`,
                    [id]
                );

            } else {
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
                        price || null,
                        pricing_note || null,
                        Number(days),
                        Number(days) - 1,
                        JSON.stringify(parsedTourDescription),
                        JSON.stringify(parsedTermsContent),
                        JSON.stringify(cleanItinerary),
                        coverFile?.path || null,
                        coverFile?.filename || null,
                        req.user.id
                    ]
                );


                pkg = result.rows[0];
            }

            /* RE-INSERT MEDIA (SOURCE OF TRUTH = FRONTEND)*/

            const existingMedia = req.body.existingMedia
                ? JSON.parse(req.body.existingMedia)
                : [];
            console.log("BACKEND received existingMedia:", existingMedia);

            let order = 1;

            // EXISTING MEDIA (from frontend)
            for (const media of existingMedia) {
                await db.query(
                    `
          INSERT INTO package_media
          (package_id, media_url, media_type, media_order)
          VALUES ($1,$2,$3,$4)
          `,
                    [pkg.id, media.url, media.type, order++]
                );
            }

            // NEW UPLOADED PACKAGE MEDIA
            for (const file of packageMediaFiles) {
                await db.query(
                    `
          INSERT INTO package_media
          (package_id, media_url, media_type, media_order)
          VALUES ($1,$2,$3,$4)
          `,
                    [
                        pkg.id,
                        file.path,
                        file.mimetype.startsWith("video") ? "video" : "image",
                        order++
                    ]
                );
            }


            /* DEBUG CHECK */
            const check = await db.query(
                `
        SELECT media_url, media_type, media_order
        FROM package_media
        WHERE package_id = $1
        ORDER BY media_order
        `,
                [pkg.id]
            );

            console.log("DB media after save:", check.rows);

            res.json({ success: true, package: pkg });

        } catch (err) {
            console.error("SAVE DRAFT ERROR:", err);
            res.status(500).json({ error: "Failed to save draft" });
        }
    }
);

/* PUBLISH DRAFT (draft → unlisted) */
router.post(
    "/package/publish/:id",
    ensureAuthenticated,
    async (req, res) => {
        try {
            const { id } = req.params;

            const result = await db.query(
                `
        SELECT *
        FROM packages
        WHERE id = $1
          AND agency_id = $2
          AND status = 'draft'
        `,
                [id, req.user.id]
            );

            if (!result.rows.length) {
                return res.status(403).json({
                    error: "Only draft packages can be published"
                });
            }

            const pkg = result.rows[0];

            // FULL VALIDATION (unchanged – already good)
            if (!pkg.name || !pkg.destination || !pkg.cover_url) {
                return res.status(400).json({ error: "Overview incomplete" });
            }

            if (!pkg.tour_description?.subheading || !pkg.tour_description?.description) {
                return res.status(400).json({ error: "Tour details incomplete" });
            }

            if (
                !Array.isArray(pkg.itinerary) ||
                pkg.itinerary.some(d => !d.title || !d.description)
            ) {
                return res.status(400).json({ error: "Itinerary incomplete" });
            }

            // Pricing rule
            const PRICE_REQUIRED = ["Group Tours", "Free & Easy", "Private Tours"];
            if (PRICE_REQUIRED.includes(pkg.style)) {
                if (!pkg.price || Number(pkg.price) <= 0) {
                    return res.status(400).json({ error: "Price required" });
                }
            } else if (!pkg.pricing_note) {
                return res.status(400).json({ error: "Pricing note required" });
            }

            // PUBLISH → UNLISTED
            const updated = await db.query(
                `
        UPDATE packages
        SET status = 'unlisted',
            updated_at = NOW()
        WHERE id = $1 AND agency_id = $2
        RETURNING *
        `,
                [id, req.user.id]
            );

            res.json({ success: true, package: updated.rows[0] });

        } catch (err) {
            console.error("PUBLISH ERROR:", err);
            res.status(500).json({ error: "Failed to publish package" });
        }
    }
);



/* TOGGLE PACKAGE VISIBILITY */
router.patch("/package/:id/visibility", ensureAuthenticated, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body; // 'listed' or 'unlisted'

        if (!["listed", "unlisted"].includes(status)) {
            return res.status(400).json({ error: "Invalid status" });
        }

        const result = await db.query(
            `
      UPDATE packages
      SET
        status = $1,
        updated_at = NOW()
      WHERE id = $2
        AND status != 'draft'
        AND agency_id = $3
      RETURNING *
      `,
            [status, id, req.user.id]
        );

        if (!result.rows.length) {
            return res.status(403).json({
                error: "Not allowed to change visibility"
            });
        }

        res.json({ success: true, package: result.rows[0] });
    } catch (err) {
        console.error("VISIBILITY ERROR:", err);
        res.status(500).json({ error: "Failed to update visibility" });
    }
});


/* DELETE PACKAGE (ANY STATUS) */
router.delete("/package/:id", ensureAuthenticated, async (req, res) => {
    try {
        const { id } = req.params;

        // Check ownership only
        const check = await db.query(
            `
      SELECT id
      FROM packages
      WHERE id = $1
        AND agency_id = $2
      `,
            [id, req.user.id]
        );

        if (!check.rows.length) {
            return res.status(403).json({
                error: "Not allowed to delete this package"
            });
        }

        // Delete media first (FK safety)
        await db.query(
            `DELETE FROM package_media WHERE package_id = $1`,
            [id]
        );

        // Delete package
        await db.query(
            `DELETE FROM packages WHERE id = $1`,
            [id]
        );

        res.json({ success: true });
    } catch (err) {
        console.error("DELETE PACKAGE ERROR:", err);
        res.status(500).json({ error: "Failed to delete package" });
    }
});


/* GET ALL PACKAGES */
router.get("/packages", ensureAuthenticated, async (req, res) => {
    try {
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
    `, [req.user.id]);

        res.json(result.rows);
    } catch (err) {
        console.error("FETCH PACKAGES ERROR:", err);
        res.status(500).json({ error: "Failed to fetch packages" });
    }
});

/* GET SINGLE PACKAGE */
router.get("/packages/:id", ensureAuthenticated, async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            `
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
      `,
            [id, req.user.id]
        );

        if (!result.rows.length) {
            return res.status(404).json({ error: "Package not found" });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("FETCH SINGLE PACKAGE ERROR:", err);
        res.status(500).json({ error: "Failed to fetch package" });
    }
});

/* PUBLIC – GET LISTED PACKAGE */
router.get("/public/packages/:id", async (req, res) => {
    try {
        const { id } = req.params;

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
      WHERE p.id = $1
        AND p.status = 'listed'
      GROUP BY
        p.id,
        u.id
    `, [id]);

        if (!result.rows.length) {
            return res.status(404).json({ error: "Package not available" });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("PUBLIC PACKAGE ERROR:", err);
        res.status(500).json({ error: "Failed to fetch package" });
    }
});

/* PUBLIC – GET ALL LISTED PACKAGES */
router.get("/public/packages", async (req, res) => {
    try {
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

        res.json(result.rows);
    } catch (err) {
        console.error("PUBLIC PACKAGES LIST ERROR:", err);
        res.status(500).json({
            error: "Failed to fetch public packages"
        });
    }
});



module.exports = router;