const { getAllImages, getPlacesImages, getPlaceImage, getExploreCountriesImages } = require("../models/imageModel");

exports.fetchImages = async function fetchImages(req, res) {
    try {
        const images = await getAllImages();
        return res.json({ success: true, data: images });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchPlaceImage = async function fetchPlaceImages(req, res) {
    try {
        const { place_id } = req.params;
        
        const images = await getPlaceImage(place_id);
        return res.json({ success: true, data: images });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchPlacesImages = async function fetchPlacesImages(req, res) {
    try {
        const { place_id } = req.params;
        
        const images = await getPlacesImages(place_id);
        return res.json({ success: true, data: images });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchExploreCountries = async function fetchExploreCountries(req, res) {
    try {
        const images = await getExploreCountriesImages();
        return res.json({ success: true, data: images });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};