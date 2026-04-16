const { getUserByUsername } = require('../models/userModel.js');

exports.generateUsername = async function generateUsername(email) {
    const username = email.split('@')[0];
    let finalUsername = username;
    let counter = 1;

    while (true) {
        const result = await getUserByUsername(finalUsername);

        if (!result) {
            break;
        }
        finalUsername = `${username}${counter}`;
        counter++;
    }
    return finalUsername;
}

exports.checkEmailFormat = async function checkEmailFormat(email) {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const isValidEmail = emailRegex.test(email);
    return isValidEmail;
}

exports.findDistance = function findDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}