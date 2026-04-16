const express = require("express");
const { ensureAuthenticated } = require("../middleware/passport");
const ensureAgency = require("../middleware/ensureAgency");
const controller = require("../controller/enquiriesController");

const router = express.Router();

router.post("/", controller.createEnquiry);

router.get("/agency", ensureAuthenticated, ensureAgency, controller.getAgencyEnquiries);
router.get("/agency/stats", ensureAuthenticated, ensureAgency, controller.getAgencyStats);

router.patch("/:id/status", ensureAuthenticated, ensureAgency, controller.updateStatus);
router.patch("/:id/package/:packageId/quote",ensureAuthenticated,ensureAgency,controller.quotePackage);

router.patch("/:id/select-package", ensureAuthenticated, ensureAgency, controller.selectPackage);
router.patch("/:id/undo", ensureAuthenticated, ensureAgency, controller.undo);

router.get("/:id", ensureAuthenticated, ensureAgency, controller.getSingleEnquiry);

module.exports = router;
