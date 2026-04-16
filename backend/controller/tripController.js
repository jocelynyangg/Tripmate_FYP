const { createTrip, getTrip, updateTrip, getUserTrips, deleteTrip, getCountries, createTripFromEnquiry } = require("../models/tripModel");
const { getTripPlaces, deleteTripPlaces, createPlaces, createItineraries } = require("../models/tripPlacesModel");
const notificationModel = require("../models/notificationModel");
const adminLogModel = require("../models/adminLogModel");
const db = require("../config/db");
const tripModel = require("../models/tripModel");

exports.fetchTripById = async function getTripById(req, res) {
    try {
        const { id } = req.params;
        const trip = await getTrip(id);

        if (!trip || !id) {
            return res.status(404).json({ success: false, msg: "Trip not found." });
        }

        return res.json({ success: true, data: trip });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchTripByUserId = async function fetchTripByUserId(req, res) {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }
        const trips = await getUserTrips(id);

        return res.json({ success: true, data: trips });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

/*
exports.fetchCountries = async function fetchCountries(req, res) {
    try {
        const countries = await getCountries();

        return res.json({ success: true, data: countries });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.create = async function create(req, res) {
    try {
        const { id } = req.user;
        const { trip } = req.body;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Signup to plan trip." });
        }

        const result = await createTrip(id, trip);
        return res.json({ success: true, msg: "Trip created successfully.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}
*/

exports.create = async function create(req, res) {
    try {
        const { id } = req.user;
        const { trip, enquiry_id, package_id } = req.body;

        if (!id) {
            return res.status(401).json({
                success: false,
                msg: "Signup to plan trip."
            });
        }

        const tripId = await createTrip(
            id,
            trip,
            enquiry_id || null,
            package_id || null
        );

        return res.json({
            success: true,
            msg: "Trip created successfully.",
            data: tripId
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({
            success: false,
            msg: "Server error: " + err.message
        });
    }
};


exports.update = async function update(req, res) {
    try {
        const { trip, places, itineraries } = req.body;
        const trip_id = trip.id;

        let deleteTripSuccess = false;
        let deleteItinerarySuccess = false;

        if (!trip_id) {
            return res.status(404).json({ success: false, msg: "Trip not found." });
        }

        const result = await updateTrip(trip_id, trip);

        const placesRes = await getTripPlaces(trip_id, "place");
        const itinerariesRes = await getTripPlaces(trip_id, "itinerary");

        if (placesRes.length > 0) {
            for (var place of placesRes) {
                await deleteTripPlaces(place.id)
                deleteTripSuccess = true;
            }
        } else {
            deleteTripSuccess = true;
        }

        if (itinerariesRes.length > 0) {
            for (var place of itinerariesRes) {
                await deleteTripPlaces(place.id);
                deleteItinerarySuccess = true;
            }
        } else {
            deleteItinerarySuccess = true;
        }

        if (places.length > 0 && deleteTripSuccess) {
            for (const place of places) {
                await createPlaces(trip_id, place);
            }
        }

        for (const dateKey of Object.keys(itineraries)) {
            const itinerary_places = itineraries[dateKey];

            if (itinerary_places.length > 0 && deleteItinerarySuccess) {
                for (const place of itinerary_places) {
                    await createItineraries(trip_id, dateKey, place);
                }
            }
        }

        return res.json({ success: true, msg: "Trip updated successfully.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.createFromEnquiry = async (req, res) => {
    try {
        const { enquiryId } = req.params;
        const userId = req.user.id;

        const tripId = await createTripFromEnquiry(enquiryId, userId);

        res.json({ success: true, trip_id: tripId });
    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            msg: "Failed to create trip from enquiry"
        });
    }
};
exports.remove = async function remove(req, res) {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Trip not found." });
        }

        const result = await deleteTrip(id);

        return res.json({ success: true, msg: "Trip deleted successfully.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}
// Get user's deleted trips (for recovery)
exports.getDeletedTrips = async function getDeletedTrips(req, res) {
    try {
        const { id } = req.user;
        
        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const result = await db.query(`
            SELECT id, title, destination, del_date, image
            FROM trip 
            WHERE user_id = $1 AND del_status = B'1'
            ORDER BY del_date DESC
            LIMIT 5
        `, [id]);

        return res.json({ success: true, data: result.rows });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

// Recover a deleted trip
exports.recoverTrip = async function recoverTrip(req, res) {
    try {
        const { id } = req.user;
        const { tripId } = req.params;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        // Check if trip belongs to user and is deleted
        const tripCheck = await db.query(`
            SELECT id, title, user_id, del_status 
            FROM trip 
            WHERE id = $1
        `, [tripId]);

        if (tripCheck.rows.length === 0) {
            return res.status(404).json({ success: false, msg: "Trip not found." });
        }

        const trip = tripCheck.rows[0];

        if (trip.user_id !== id) {
            return res.status(403).json({ success: false, msg: "You don't have permission to recover this trip." });
        }

        if (trip.del_status?.toString() !== '1' && trip.del_status !== true) {
            return res.status(400).json({ success: false, msg: "This trip is not deleted." });
        }

        // Recover the trip
        await db.query(`
            UPDATE trip 
            SET del_status = B'0', del_date = NULL 
            WHERE id = $1
        `, [tripId]);

        // Create notification
        await notificationModel.createNotification(
            id,
            'trip_recovery',
            'Trip Recovered',
            `Your trip "${trip.title}" has been successfully recovered!`,
            tripId.toString()
        );

        // Log the recovery action (fire-and-forget to reduce DB load)
        adminLogModel.createLog(
            id,
            'recover_trip',
            'trip',
            tripId.toString(),
            `User recovered deleted trip: "${trip.title}"`
        ).catch(err => console.error('Failed to log trip recovery:', err));

        return res.json({ 
            success: true, 
            msg: `Trip "${trip.title}" has been recovered successfully!`,
            data: { tripId, title: trip.title }
        });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}
exports.getMemories = async (req, res) => {
    try {
        const { id } = req.params; // This gets the '85' from your URL
        const data = await tripModel.getTripMemories(id);

        if (!data) {
            return res.status(404).json({ success: false, msg: "Trip not found" });
        }

        res.status(200).json({ success: true, data: data });
    } catch (err) {
        console.error("Error fetching memories:", err);
        res.status(500).json({ success: false, msg: "Server error fetching memories" });
    }
};

exports.getAllCountries = async (req, res) => {
    try {
        const data = await getCountries();
        res.status(200).json({ success: true, data: data });
    } catch (err) {
        console.error("Error fetching memories:", err);
        res.status(500).json({ success: false, msg: "Server error fetching memories" });
    }
}