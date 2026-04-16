const express = require('express');
const { managePackage, publishDraftPackage, updatePackageVisibility, deletePkg, fetchAllPackages, fetchPackage, fetchPublicPackage, fetchAllPublicPackages, fetchListedPackages } = require('../controller/packageController');
const { ensureAuthenticated } = require('../middleware/passport');
const uploadagencymedia = require("../middleware/uploadagencymedia");

const router = express.Router();

router.post("/package/draft", ensureAuthenticated, uploadagencymedia.any(), managePackage);
router.post("/package/publish/:id", ensureAuthenticated, publishDraftPackage);
router.patch("/package/:id/visibility", ensureAuthenticated, updatePackageVisibility);
router.delete("/package/:id", ensureAuthenticated, deletePkg);
router.get("/packages", ensureAuthenticated, fetchAllPackages);
router.get("/packages/listed", ensureAuthenticated, fetchListedPackages);
router.get("/packages/:id", ensureAuthenticated, fetchPackage);
router.get("/public/packages/:id", fetchPublicPackage);
router.get("/public/packages", fetchAllPublicPackages);

module.exports = router;