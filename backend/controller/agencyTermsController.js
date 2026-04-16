const AgencyTerms = require("../models/agencyTermsModel");

exports.getTerms = async (req, res) => {
  try {
    const agencyId = req.user.id; 
    const content = await AgencyTerms.getByAgencyId(agencyId);
    res.json(content || null);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch terms" });
  }
};

exports.saveTerms = async (req, res) => {
  try {
    const agencyId = req.user.id; 
    const { content } = req.body;

    if (!content?.sections) {
      return res.status(400).json({ error: "Invalid terms content" });
    }

    await AgencyTerms.upsert(agencyId, content);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save terms" });
  }
};
