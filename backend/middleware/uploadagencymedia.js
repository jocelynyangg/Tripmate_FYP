const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;

const storage = new CloudinaryStorage({
    cloudinary,
    params: {
        folder: "packages",
        resource_type: "auto" // image + video
    }
});

const upload = multer({ storage });

module.exports = upload;