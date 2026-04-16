const { findDistance } = require("../common/utils");
const { getAllPlaces, getAllCountries, getPlace } = require("../models/placeModel");

exports.fetchPlaces = async function fetchPlaces(req, res) {
    try {
        const places = await getAllPlaces();
        return res.json({ success: true, data: places });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.optimizeRoute = async function optimalRoute(req, res) {
    try {
        const { places } = req.body;

        if (!Array.isArray(places) || places.length === 0) {
            return res.status(400).json({ success: false, msg: "No places added to optimize route." });
        }

        const start = places[0];
        const end = places[places.length - 1];

        const unvisited = places.slice(1, -1);
        const route = [start];
        let current = start;

        while (unvisited.length) {
            // find nearest neighbor
            let nearestIndex = 0;
            let nearestDist = Infinity;

            for (let i = 0; i < unvisited.length; i++) {
                const dist = findDistance(
                    Number(current.latitude),
                    Number(current.longitude),
                    Number(unvisited[i].latitude),
                    Number(unvisited[i].longitude)
                );

                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestIndex = i;
                }
            }
            current = unvisited.splice(nearestIndex, 1)[0];
            route.push(current);
        }

        route.push(end);

        const optimalRoute = route.map((place, i) => ({
            ...place,
            place_order: i + 1
        }));

        return res.json({ success: true, data: optimalRoute });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchCountries = async function fetchCountries(req, res) {
    try {
        const countries = await getAllCountries();
        return res.json({ success: true, data: countries });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.filterPlace = async function filterPlace(req, res) {
    try {
        const { place } = req.params;

        const places = await getPlace(place);
        return res.json({ success: true, data: places });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};