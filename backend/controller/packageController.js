const { findPackage, updatePackage, deleteMediaByPackageId, createPackage, createPackageMedia, updatePackageStatus, updateVisibility, checkOwnership, deletePackage, getAllPackages, getPackageById, getPublicPackage, getAllPublicPackages, getDraftPackages, getListedPackages } = require("../models/packageModel");

/*SAVE / UPDATE DRAFT*/
exports.managePackage = async function managePackage(req, res) {
    try {
        const { id, name, style, destination, price, pricing_note, days, tour_description, terms_content, cover_removed } = req.body;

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

        let pkg;
        /*UPDATE OR CREATE PACKAGE*/
        if (id) {

            // Load existing package FIRST
            pkg = await findPackage(id, req.user.id);

            if (!pkg) {
                return res.status(404).json({ error: "Package not found" });
            }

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

            const packageDetails = {
                name,
                style,
                destination,
                price: price || null,
                pricing_note: pricing_note || null,
                days,
                yeaterday: days - 1,
                parsedTourDescription: JSON.stringify(parsedTourDescription),
                parsedTermsContent: JSON.stringify(parsedTermsContent),
                cleanItinerary: JSON.stringify(cleanItinerary),
                newCoverUrl,
                newCoverPublicId,
                id,
                userId: req.user.id
            }
            pkg = await updatePackage(packageDetails);

            await deleteMediaByPackageId(id);

        } else {
            const packageDetails = {
                name,
                style,
                destination,
                price: price || null,
                pricing_note: pricing_note || null,
                days: Number(days),
                yeaterday: Number(days) - 1,
                parsedTourDescription: JSON.stringify(parsedTourDescription),
                parsedTermsContent: JSON.stringify(parsedTermsContent),
                cleanItinerary: JSON.stringify(cleanItinerary),
                coverFilePath: coverFile?.path || null,
                coverFileFilename: coverFile?.filename || null,
                userId: req.user.id
            }

            pkg = await createPackage(packageDetails);
        }

        /* RE-INSERT MEDIA (SOURCE OF TRUTH = FRONTEND)*/

        const existingMedia = req.body.existingMedia
            ? JSON.parse(req.body.existingMedia)
            : [];


        let order = 1;

        // EXISTING MEDIA (from frontend)
        for (const media of existingMedia) {
            await createPackageMedia(pkg.id, media.url, media.type, order++);
        }

        // NEW UPLOADED PACKAGE MEDIA
        for (const file of packageMediaFiles) {
            await createPackageMedia(pkg.id,
                file.path,
                file.mimetype.startsWith("video") ? "video" : "image",
                order++
            );
        }


        // /* DEBUG CHECK */
        // const check = await db.query(
        //     `
        // SELECT media_url, media_type, media_order
        // FROM package_media
        // WHERE package_id = $1
        // ORDER BY media_order
        // `,
        //     [pkg.id]
        // );

        // console.log("DB media after save:", check.rows);

        res.json({ success: true, package: pkg });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

/* PUBLISH DRAFT (draft → unlisted) */
exports.publishDraftPackage = async function publishDraftPackage(req, res) {
    try {
        const { id } = req.params;

        const result = await getDraftPackages(id, req.user.id);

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
        const updated = await updatePackageStatus(id, req.user.id, "unlisted")

        res.json({ success: true, package: updated.rows[0] });

    } catch (err) {
        console.error("PUBLISH ERROR:", err);
        res.status(500).json({ error: "Failed to publish package" });
    }
}

/* TOGGLE PACKAGE VISIBILITY */
exports.updatePackageVisibility = async function updatePackageVisibility(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.body; // 'listed' or 'unlisted'

        if (!["listed", "unlisted"].includes(status)) {
            return res.status(400).json({ error: "Invalid status" });
        }

        const result = await updateVisibility(id, req.user.id, status);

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
}

/* DELETE PACKAGE (ANY STATUS) */
exports.deletePkg = async function deletePkg(req, res) {
    try {
        const { id } = req.params;

        // Check ownership only
        const check = await checkOwnership(id, req.user.id);

        if (!check.rows.length) {
            return res.status(403).json({
                error: "Not allowed to delete this package"
            });
        }

        // Delete media first (FK safety)
        await deleteMediaByPackageId(id);

        // Delete package
        await deletePackage(id);

        res.json({ success: true });
    } catch (err) {
        console.error("DELETE PACKAGE ERROR:", err);
        res.status(500).json({ error: "Failed to delete package" });
    }
}

/* GET ALL PACKAGES */
exports.fetchAllPackages = async function fetchAllPackages(req, res) {
    try {
        const result = await getAllPackages(req.user.id);

        res.json(result.rows);
    } catch (err) {
        console.error("FETCH PACKAGES ERROR:", err);
        res.status(500).json({ error: "Failed to fetch packages" });
    }
}

/* GET SINGLE PACKAGE */
exports.fetchPackage = async function fetchPackage(req, res) {
    try {
        const { id } = req.params;

        const result = await getPackageById(id, req.user.id);

        if (!result.rows.length) {
            return res.status(404).json({ error: "Package not found" });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("FETCH SINGLE PACKAGE ERROR:", err);
        res.status(500).json({ error: "Failed to fetch package" });
    }
}

/* PUBLIC – GET LISTED PACKAGE */
exports.fetchPublicPackage = async function fetchPublicPackage(req, res) {
    try {
        const { id } = req.params;

        const result = await getPublicPackage(id);

        if (!result.rows.length) {
            return res.status(404).json({ error: "Package not available" });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("PUBLIC PACKAGE ERROR:", err);
        res.status(500).json({ error: "Failed to fetch package" });
    }
}

/* PUBLIC – GET ALL LISTED PACKAGES */
exports.fetchAllPublicPackages = async function fetchAllPublicPackages(req, res) {
    try {
        const result = await getAllPublicPackages();

        res.json(result.rows);
    } catch (err) {
        console.error("PUBLIC PACKAGES LIST ERROR:", err);
        res.status(500).json({
            error: "Failed to fetch public packages"
        });
    }
}

exports.fetchListedPackages = async function fetchListedPackages(req, res) {
    try {
        const { id } = req.user;
        const result = await getListedPackages(id);

        res.json(result.rows);
    } catch (err) {
        console.error("PUBLIC PACKAGES LIST ERROR:", err);
        res.status(500).json({
            error: "Failed to fetch listed packages"
        });
    }
}