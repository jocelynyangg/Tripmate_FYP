// routes/multimedia.js
const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const cloudinary = require("cloudinary").v2;
const { createMedia, updateMedia } = require("../controller/multimediaController");
const { ensureAuthenticated } = require("../middleware/passport");


// CREATE multimedia
router.post("/api/multimedia/create", ensureAuthenticated, async (req, res, next) => {
    console.log("📥 /api/multimedia POST body:", req.body, "user:", req.user?.id);
    try {
        req.body.userId = req.user.id;
        return createMedia(req, res, next);
    } catch (err) {
        console.error("Error in create multimedia route wrapper:", err);
        return res.status(500).json({ success: false, msg: "Server error" });
    }
});

// READ multimedia
router.get("/api/multimedia/byId/:tripId", async (req, res) => {
    const { tripId } = req.params;

    if (!tripId) {
        return res.status(400).json({ success: false, msg: "Trip not found." });
    }

    try {
        let query = `
            SELECT * 
            FROM multimedia 
            WHERE trip_id = $1
            order by created_at
        `;
        const params = [tripId];

        const result = await pool.query(query, params);
        return res.json({ success: true, data: result.rows });

    } catch (err) {
        console.error("Error fetching multimedia:", err);
        return res.status(500).json({ success: false, msg: "Server error" });
    }
});

router.get("/api/multimedia/unassigned/:tripId", ensureAuthenticated, async (req, res) => {
    const userId = req.user.id;
    const { tripId } = req.params;

    if (!tripId) {
        return res.status(400).json({ success: false, msg: "Trip not found." });
    }

    try {
        let query = `
            SELECT * 
            FROM multimedia 
            WHERE trip_id = $1 AND user_id = $2 AND place_id IS NULL
            order by created_at
        `;
        const params = [tripId, userId];

        const result = await pool.query(query, params);
        return res.json({ success: true, data: result.rows });

    } catch (err) {
        console.error("Error fetching multimedia:", err);
        return res.status(500).json({ success: false, msg: "Server error" });
    }
});

// DELETE multimedia (DB + Cloudinary)
router.delete("/api/multimedia/delete/:publicId",
    async (req, res) => {
        const { publicId } = req.params;

        if (!publicId) {
            return res
                .status(400)
                .json({ success: false, msg: "Missing publicId in URL" });
        }

        try {
            // 1) Delete row from DB using cloudinary_public_id
            const dbResult = await pool.query(
                "DELETE FROM multimedia WHERE cloudinary_public_id = $1 RETURNING *",
                [publicId]
            );

            if (dbResult.rowCount === 0) {
                return res
                    .status(404)
                    .json({
                        success: false,
                        msg: "Media not found or not owned by this user",
                    });
            }

            // 2) Try deleting from Cloudinary (image first, then video fallback)
            try {
                let cRes = await cloudinary.uploader.destroy(publicId, {
                    resource_type: "image",
                });

                if (cRes.result === "not found") {
                    cRes = await cloudinary.uploader.destroy(publicId, {
                        resource_type: "video",
                    });
                }

                console.log("Cloudinary destroy result:", cRes);
            } catch (cloudErr) {
                console.error("Cloudinary delete error:", cloudErr);
                // We don't fail the whole request if Cloudinary delete fails;
                // DB row is already gone.
            }

            return res.json({ success: true, msg: "Media deleted." });
        } catch (err) {
            console.error("Error deleting multimedia:", err);
            return res
                .status(500)
                .json({ success: false, msg: "Server error", error: err.message });
        }
    }
);

router.post("/api/multimedia/update", updateMedia);

module.exports = router;
