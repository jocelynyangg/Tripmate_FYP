const express = require("express");
const router = express.Router();
const { ensureAuthenticated } = require("../middleware/passport");
const ensureAgency = require("../middleware/ensureAgency");

const {
  getTerms,
  saveTerms
} = require("../controller/agencyTermsController");

router.get("/agency/terms", ensureAuthenticated, ensureAgency, getTerms);
router.post("/agency/terms", ensureAuthenticated, ensureAgency, saveTerms);

module.exports = router;
