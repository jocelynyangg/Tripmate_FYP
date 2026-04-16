// backend/controller/multimediaController.js
const { createMultimedia, updateMultimedia } = require("../models/multimediaModel");

exports.createMedia = async (req, res) => {
    try {
        // always use authenticated user from Passport
        const user_id = req.user?.id;

        if (!user_id) {
            return res
                .status(401)
                .json({ error: "Not authenticated. Please log in again." });
        }

        const {
            trip_id,
            place_id,
            cloudinary_public_id,
            url,
            title,
            media_type,
            place_name,
            accuracy_m,
            lat,
            lng,
            created_at,
            address
        } = req.body;

        if (!cloudinary_public_id || !url || !title || !media_type) {
            return res.status(400).json({
                error: "cloudinaryPublicId, url, title and mediaType are required",
            });
        }

        const saved = await createMultimedia({
            trip_id,
            place_id,
            user_id,
            cloudinary_public_id,
            url,
            title,
            media_type,
            place_name,
            accuracy_m,
            lat,
            lng,
            created_at,
            address
        });

        return res.status(201).json(saved);
    } catch (err) {
        console.error("Error saving multimedia:", err);
        return res.status(500).json({ error: "Failed to save multimedia", err });
    }
};

exports.updateMedia = async (req, res) => {
    try {
        const { media_id, place_id, place_name, lat, lng } = req.body;
        await updateMultimedia(media_id, place_id, place_name, lat, lng);

        return res.json({ success: true, msg: "Media updated." });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}