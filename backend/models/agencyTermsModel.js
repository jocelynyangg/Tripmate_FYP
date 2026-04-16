const db = require("../config/db");

exports.getByAgencyId = async (agencyId) => {
  const result = await db.query(
    `SELECT content FROM agency_terms WHERE agency_id = $1`,
    [agencyId]
  );
  return result.rows[0]?.content || null;
};

exports.upsert = async (agencyId, content) => {
  return db.query(
    `
    INSERT INTO agency_terms (agency_id, content, updated_at)
    VALUES ($1, $2, NOW())
    ON CONFLICT (agency_id)
    DO UPDATE SET
      content = EXCLUDED.content,
      updated_at = NOW()
    `,
    [agencyId, content]
  );
};
